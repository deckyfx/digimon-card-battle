import React, { useState, useEffect } from "react";
import { ClientSDK } from "../../ClientSDK";
import { HandArea } from "../components/HandArea";
import { ActiveArea } from "../components/ActiveArea";
import { PromptDialog } from "../components/PromptDialog";
import type { CardData } from "../components/Card";
import "./BattleArena.css";

interface Props {
  battleId: string;
  playerId: string;
}

interface BattleState {
  p1: PlayerState;
  p2: PlayerState;
}

interface PlayerState {
  name: string;
  deck_name: string;
  phase: string | null;
  win_count: number;
  a_name: string;
  a_level: string;
  a_hp: number;
  a_c_power: number;
  a_c_attack: string | null;
  a_t_power: number;
  a_t_attack: string | null;
  a_x_power: number;
  a_x_attack: string | null;
  a_x_effect: string | null;
  a_attack: string | null;
  a_speciality: string | null;
  a_penalty: string | null;
  support_effect: string | null;
  support_card_name: string | null;
  dp_total: number;
  dp_count: number;
  deck_count: number;
  trash_count: number;
  is_turn: boolean;
  hand_cards: Record<number, CardData>;
}

/**
 * BattleArena - Main battle page with TUI-inspired layout
 * Layout Structure:
 * - Top: Opponent's hand area
 * - Middle (Prompt Area): Interactive prompts and dialogs
 * - Middle (Battle Area): Active Digimon cards (P1 vs P2)
 * - Bottom: Player's hand area
 * - Bottom: Phase information
 */
export function BattleArena({ battleId, playerId }: Props) {
  const [connected, setConnected] = useState(false);
  const [battleStarted, setBattleStarted] = useState(false);
  const [battleState, setBattleState] = useState<BattleState | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<any>(null);
  const [selectedCardSlot, setSelectedCardSlot] = useState<number | undefined>(
    undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [client, setClient] = useState<ClientSDK | null>(null);

  // Determine which player is "me" (p1 or p2)
  // TODO: In a real implementation, this should be determined by server response
  const myPlayerKey: "p1" | "p2" = "p1";

  useEffect(() => {
    const wsUrl = `ws://localhost:10020/ws/battle`;
    const newClient = new ClientSDK(playerId, wsUrl, battleId);

    // Setup event handlers
    newClient.onConnected = (data) => {
      console.log("Connected to battle:", data);
      setConnected(true);
      setError(null);
    };

    newClient.onServerCommand = (command: string) => {
      const parts = command.split("|");
      const commandType = parts[0];

      switch (commandType) {
        case "ui": {
          const subtype = parts[2];
          if (subtype === "set-value") {
            try {
              const jsonData = parts.slice(4).join("|") || "{}";
              const data = JSON.parse(jsonData);
              setBattleState(data);
            } catch (err) {
              console.error("Failed to parse battle state:", err);
            }
          }
          break;
        }

        case "prompt": {
          const commandId = parts[1];
          const question = parts[3];
          const buttons = parts.slice(4);
          setPendingPrompt({ commandId, question, buttons, type: "prompt" });
          break;
        }

        case "pick": {
          const commandId = parts[1];
          const question = parts[3];
          const skipable = parts[4] === "1";
          const sources = parts.slice(5);
          setPendingPrompt({
            commandId,
            question,
            options: sources,
            skipable,
            type: "pick",
          });
          break;
        }

        case "attack": {
          const commandId = parts[1];
          setPendingPrompt({ commandId, type: "attack" });
          break;
        }
      }
    };

    newClient.onMessage = (data) => {
      if (data.type === "battleBegin") {
        console.log("Battle started!");
        setBattleStarted(true);
      } else if (data.type === "disbanded") {
        console.log("Battle disbanded:", data.reason);
        setError(data.reason || "Battle was disbanded");
        setBattleStarted(false);
      } else if (data.type === "error") {
        setError(data.message);
      }
    };

    newClient.onDisconnected = () => {
      setConnected(false);
      console.log("Disconnected from battle server");
    };

    newClient.onError = (err) => {
      console.error("WebSocket error:", err);
      setError("Connection error. Please try again.");
    };

    // Connect to server
    newClient.connect().catch((err) => {
      console.error("Failed to connect:", err);
      setError("Failed to connect to battle server");
    });

    setClient(newClient);

    // Cleanup on unmount
    return () => {
      newClient.disconnect();
    };
  }, [battleId, playerId]);

  const handleCardClick = (slot: number) => {
    // If there's a pending pick prompt, send the card selection
    if (pendingPrompt && pendingPrompt.type === "pick") {
      const option = `hand-${slot}`;
      if (pendingPrompt.options.includes(option)) {
        handlePromptResponse(option);
        setSelectedCardSlot(undefined);
        return;
      }
    }

    // Otherwise, just select the card visually
    setSelectedCardSlot(slot === selectedCardSlot ? undefined : slot);
  };

  const handlePromptResponse = (response: string) => {
    if (!client || !pendingPrompt) return;

    if (pendingPrompt.type === "attack") {
      client.send({
        type: "attack",
        data: `attack:${pendingPrompt.commandId}:${myPlayerKey}:${response}`,
      });
    } else if (pendingPrompt.type === "pick") {
      client.send({
        type: "report",
        data: `report:${pendingPrompt.commandId}:${response}`,
      });
    } else {
      client.send({
        type: "report",
        data: `report:${pendingPrompt.commandId}:${response}`,
      });
    }

    setPendingPrompt(null);
  };

  // Error state
  if (error) {
    return (
      <div className="battle-screen error-screen">
        <div className="error-box">
          <h2 className="error-title">Error</h2>
          <p className="error-message">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="reload-button"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  // Connecting state
  if (!connected) {
    return (
      <div className="battle-screen connecting-screen">
        <div className="status-box">
          <div className="loading-spinner" />
          <h2 className="status-title">Connecting to Battle Server...</h2>
          <p className="status-message">Please wait</p>
        </div>
      </div>
    );
  }

  // Waiting for opponent
  if (!battleStarted || !battleState) {
    return (
      <div className="battle-screen waiting-screen">
        <div className="status-box">
          <div className="waiting-icon">⏳</div>
          <h2 className="status-title">Waiting for Second Player...</h2>
          <p className="status-message">
            Battle will start when both players are ready
          </p>
          <div className="loading-dots">
            <span className="dot"></span>
            <span className="dot"></span>
            <span className="dot"></span>
          </div>
        </div>
      </div>
    );
  }

  // Battle UI - Main Layout
  const myPlayer = battleState[myPlayerKey];
  const opponentKey = myPlayerKey === "p1" ? "p2" : "p1";
  const opponentPlayer = battleState[opponentKey];

  return (
    <div className="battle-screen">
      <div className="battle-arena">
        {/* Opponent Hand Area (Top) */}
        <div className="opponent-area">
          <div className="player-header">
            <h3 className="player-name">{opponentPlayer.name}</h3>
            <span className="deck-name">{opponentPlayer.deck_name}</span>
            {opponentPlayer.is_turn && (
              <span className="turn-indicator opponent-turn">
                THEIR TURN
              </span>
            )}
            {opponentPlayer.phase && (
              <span className="phase-badge">{opponentPlayer.phase}</span>
            )}
          </div>
          <HandArea
            cards={opponentPlayer.hand_cards}
            isHidden={true}
            isMyHand={false}
            deckCount={opponentPlayer.deck_count}
            trashCount={opponentPlayer.trash_count}
            winCount={opponentPlayer.win_count}
          />
        </div>

        {/* Battle Area (Middle) */}
        <div className="battle-area">
          <ActiveArea
            player="p1"
            name={myPlayer.a_name}
            level={myPlayer.a_level}
            hp={myPlayer.a_hp}
            cPower={myPlayer.a_c_power}
            tPower={myPlayer.a_t_power}
            xPower={myPlayer.a_x_power}
            xEffect={myPlayer.a_x_effect}
            specialty={myPlayer.a_speciality}
            dpTotal={myPlayer.dp_total}
            dpCount={myPlayer.dp_count}
            supportEffect={myPlayer.support_effect}
            supportCardName={myPlayer.support_card_name}
          />

          <div className="vs-divider">
            <div className="vs-text">VS</div>
          </div>

          <ActiveArea
            player="p2"
            name={opponentPlayer.a_name}
            level={opponentPlayer.a_level}
            hp={opponentPlayer.a_hp}
            cPower={opponentPlayer.a_c_power}
            tPower={opponentPlayer.a_t_power}
            xPower={opponentPlayer.a_x_power}
            xEffect={opponentPlayer.a_x_effect}
            specialty={opponentPlayer.a_speciality}
            dpTotal={opponentPlayer.dp_total}
            dpCount={opponentPlayer.dp_count}
            supportEffect={opponentPlayer.support_effect}
            supportCardName={opponentPlayer.support_card_name}
          />
        </div>

        {/* My Hand Area (Bottom) */}
        <div className="my-area">
          <HandArea
            cards={myPlayer.hand_cards}
            isHidden={false}
            isMyHand={true}
            onCardClick={handleCardClick}
            selectedSlot={selectedCardSlot}
            deckCount={myPlayer.deck_count}
            trashCount={myPlayer.trash_count}
            winCount={myPlayer.win_count}
          />
          <div className="player-header">
            <h3 className="player-name">{myPlayer.name}</h3>
            <span className="deck-name">{myPlayer.deck_name}</span>
            {myPlayer.is_turn && (
              <span className="turn-indicator my-turn">YOUR TURN</span>
            )}
            {myPlayer.phase && (
              <span className="phase-badge">{myPlayer.phase}</span>
            )}
          </div>
        </div>
      </div>

      {/* Prompt Dialog */}
      {pendingPrompt && (
        <PromptDialog
          prompt={pendingPrompt}
          handCards={myPlayer.hand_cards}
          attackInfo={
            pendingPrompt.type === "attack"
              ? {
                  cAttack: myPlayer.a_c_attack,
                  cPower: myPlayer.a_c_power,
                  tAttack: myPlayer.a_t_attack,
                  tPower: myPlayer.a_t_power,
                  xAttack: myPlayer.a_x_attack,
                  xPower: myPlayer.a_x_power,
                }
              : undefined
          }
          onResponse={handlePromptResponse}
        />
      )}
    </div>
  );
}
