import React, { useState, useEffect } from "react";
import { ClientSDK } from "../../ClientSDK";
import { HandArea } from "../components/HandArea";
import { ActiveArea } from "../components/ActiveArea";
import { PromptDialog } from "../components/PromptDialog";
import type { CardData } from "../components/Card";
import type { IBattleState, IPlayerBattleState } from "../../system/battle-state";
import "./BattleArena.css";

interface Props {
  battleId: string;
  playerId: string;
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
  const [battleState, setBattleState] = useState<IBattleState | null>(null);
  const [stateVersion, setStateVersion] = useState(0);
  const [pendingPrompt, setPendingPrompt] = useState<any>(null);
  const [selectedCardSlot, setSelectedCardSlot] = useState<number | undefined>(
    undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [client, setClient] = useState<ClientSDK | null>(null);
  const [myPlayerKey, setMyPlayerKey] = useState<"p1" | "p2" | null>(null);

  useEffect(() => {
    const wsUrl = `ws://localhost:10020/ws/battle`;
    const newClient = new ClientSDK(playerId, wsUrl, battleId);

    // Setup event handlers
    newClient.onConnected = (data) => {
      console.log("Connected to battle:", data);
      setConnected(true);
      setError(null);

      // Set player key from server
      if (data.playerKey) {
        setMyPlayerKey(data.playerKey);
      }
    };

    newClient.onServerCommand = (command: string) => {
      const parts = command.split("|");
      const commandType = parts[0];

      switch (commandType) {
        case "ui": {
          const subtype = parts[2];
          if (subtype === "set-value-msgpack") {
            // Handle MessagePack-encoded state (30-50% smaller)
            (async () => {
              try {
                const base64Data = parts[4];
                if (!base64Data) {
                  console.error("No base64 data in set-value-msgpack message");
                  return;
                }
                const { BattleStateClient } = await import("../../system/battle-state");
                const state = BattleStateClient.deserialize(base64Data);
                setBattleState({
                  p1: state.p1,
                  p2: state.p2,
                });
                setStateVersion((v) => v + 1);
              } catch (err) {
                console.error("Failed to deserialize MessagePack battle state:", err);
              }
            })();
          } else if (subtype === "set-value") {
            // Legacy JSON support (for backwards compatibility)
            try {
              const jsonData = parts.slice(4).join("|") || "{}";
              const data = JSON.parse(jsonData);
              setBattleState(data);
              setStateVersion((v) => v + 1);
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
  if (!battleStarted || !battleState || !myPlayerKey) {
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
            <span className="deck-name">{opponentPlayer.deckName}</span>
            {opponentPlayer.isTurn && (
              <span className="turn-indicator opponent-turn">
                THEIR TURN
              </span>
            )}
            {opponentPlayer.phase && (
              <span className="phase-badge">{opponentPlayer.phase}</span>
            )}
          </div>
          <HandArea
            cards={opponentPlayer.handCards}
            isHidden={false}
            isMyHand={false}
            deckCount={opponentPlayer.deckCount}
            trashCount={opponentPlayer.trashCount}
            trashTopCardId={opponentPlayer.trashTopCardId}
            winCount={opponentPlayer.winCount}
            stateVersion={stateVersion}
          />
        </div>

        {/* Battle Area (Middle) */}
        <div className="battle-area">
          <ActiveArea
            player="p1"
            name={myPlayer.activeDigimon.name}
            level={myPlayer.activeDigimon.level}
            specialty={myPlayer.activeDigimon.specialty}
            cardId={myPlayer.activeDigimon.cardId}
            hp={myPlayer.activeDigimon.hp}
            cPower={myPlayer.activeDigimon.cPower}
            tPower={myPlayer.activeDigimon.tPower}
            xPower={myPlayer.activeDigimon.xPower}
            cAttack={myPlayer.activeDigimon.cAttack}
            tAttack={myPlayer.activeDigimon.tAttack}
            xAttack={myPlayer.activeDigimon.xAttack}
            xEffect={myPlayer.activeDigimon.xEffect}
            dpTotal={myPlayer.dpTotal}
            dpCount={myPlayer.dpCount}
            dpTopCardId={myPlayer.dpTopCardId}
            supportCardId={myPlayer.supportCard.cardId}
            supportCardName={myPlayer.supportCard.cardName}
            supportEffect={myPlayer.supportCard.effect}
            supportFaceDown={myPlayer.supportCard.faceDown}
            stateVersion={stateVersion}
          />

          <div className="vs-divider">
            <div className="vs-text">VS</div>
          </div>

          <ActiveArea
            player="p2"
            name={opponentPlayer.activeDigimon.name}
            level={opponentPlayer.activeDigimon.level}
            specialty={opponentPlayer.activeDigimon.specialty}
            cardId={opponentPlayer.activeDigimon.cardId}
            hp={opponentPlayer.activeDigimon.hp}
            cPower={opponentPlayer.activeDigimon.cPower}
            tPower={opponentPlayer.activeDigimon.tPower}
            xPower={opponentPlayer.activeDigimon.xPower}
            cAttack={opponentPlayer.activeDigimon.cAttack}
            tAttack={opponentPlayer.activeDigimon.tAttack}
            xAttack={opponentPlayer.activeDigimon.xAttack}
            xEffect={opponentPlayer.activeDigimon.xEffect}
            dpTotal={opponentPlayer.dpTotal}
            dpCount={opponentPlayer.dpCount}
            dpTopCardId={opponentPlayer.dpTopCardId}
            supportCardId={opponentPlayer.supportCard.cardId}
            supportCardName={opponentPlayer.supportCard.cardName}
            supportEffect={opponentPlayer.supportCard.effect}
            supportFaceDown={opponentPlayer.supportCard.faceDown}
            stateVersion={stateVersion}
          />
        </div>

        {/* My Hand Area (Bottom) */}
        <div className="my-area">
          <HandArea
            cards={myPlayer.handCards}
            isHidden={false}
            isMyHand={true}
            onCardClick={handleCardClick}
            selectedSlot={selectedCardSlot}
            deckCount={myPlayer.deckCount}
            trashCount={myPlayer.trashCount}
            trashTopCardId={myPlayer.trashTopCardId}
            winCount={myPlayer.winCount}
            stateVersion={stateVersion}
            prompt={pendingPrompt}
            onPromptResponse={handlePromptResponse}
            activeDigimonName={myPlayer.activeDigimon.name}
          />
          <div className="player-header">
            <h3 className="player-name">{myPlayer.name}</h3>
            <span className="deck-name">{myPlayer.deckName}</span>
            {myPlayer.isTurn && (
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
          handCards={myPlayer.handCards}
          attackInfo={
            pendingPrompt.type === "attack"
              ? {
                  cAttack: myPlayer.activeDigimon.cAttack,
                  cPower: myPlayer.activeDigimon.cPower,
                  tAttack: myPlayer.activeDigimon.tAttack,
                  tPower: myPlayer.activeDigimon.tPower,
                  xAttack: myPlayer.activeDigimon.xAttack,
                  xPower: myPlayer.activeDigimon.xPower,
                  xEffect: myPlayer.activeDigimon.xEffect,
                }
              : undefined
          }
          onResponse={handlePromptResponse}
        />
      )}
    </div>
  );
}
