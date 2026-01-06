import React, { useState, useEffect } from "react";
import { ClientSDK } from "../../ClientSDK";
import { HandArea } from "../components/HandArea";
import { ActiveArea } from "../components/ActiveArea";
import { PromptDialog } from "../components/PromptDialog";
import { DialogBox } from "../components/DialogBox";
import type { CardData } from "../components/Card";
import type { IBattleState, IPlayerBattleState } from "../../system/battle-state";
import { SignalQueueProvider, useSignalQueue } from "../contexts/SignalQueueContext";
import type {
  MoveSignal,
  StateSignal,
  PromptSignal,
  PickSignal,
  AttackSignal,
  InfoSignal,
  CueSignal,
  DialogSignal,
} from "../types/signals";
import "./BattleArena.css";

interface Props {
  battleId: string;
  playerId: string;
}

/**
 * BattleArenaInner - Inner component that uses the SignalQueueContext
 * Handles WebSocket connections and signal processing
 */
function BattleArenaInner({ battleId, playerId }: Props) {
  // Use signal queue context
  const { enqueueSignal, battleState, currentPrompt, currentDialog, zones, setMyPlayerKey, hidingZones } = useSignalQueue();
  const [connected, setConnected] = useState(false);
  const [battleStarted, setBattleStarted] = useState(false);
  const [stateVersion, setStateVersion] = useState(0);
  const [selectedCardSlot, setSelectedCardSlot] = useState<number | undefined>(
    undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [client, setClient] = useState<ClientSDK | null>(null);
  const [myPlayerKey, setLocalPlayerKey] = useState<"p1" | "p2" | null>(null);

  useEffect(() => {
    const wsUrl = `ws://localhost:10020/ws/battle`;
    const newClient = new ClientSDK(playerId, wsUrl, battleId);

    // Setup event handlers
    newClient.onConnected = (data) => {
      console.log("Connected to battle:", data);
      setConnected(true);
      setError(null);

      // Set player key from server (both local state and context)
      if (data.playerKey) {
        setLocalPlayerKey(data.playerKey); // Local state for component logic
        setMyPlayerKey(data.playerKey); // Context for animation system
      }
    };

    newClient.onServerCommand = (command: string) => {
      const parts = command.split("|");
      const commandType = parts[0];
      const timestamp = Date.now();

      // Parse and enqueue signals instead of executing directly
      switch (commandType) {
        case "ui": {
          const cmdId = parts[1];
          const subtype = parts[2];

          if (subtype === "move-card") {
            // Move animation signal
            // Format: ui|cmdId|move-card|player|from|to|movingCardId|sourceAfterCardId|targetAfterCardId
            const signal: MoveSignal = {
              type: "move",
              id: cmdId || "",
              player: parts[3] || "p1", // "p1" or "p2"
              from: parts[4] || "deck", // "deck", "hand-1", etc.
              to: parts[5] || "hand-1", // "hand-2", "active", etc.
              movingCardId: parts[6] || "", // Card being animated
              sourceAfterCardId: parts[7] || "", // What source shows after
              targetAfterCardId: parts[8] || "", // What target shows after
              timestamp,
            };
            enqueueSignal(signal);
          } else if (subtype === "set-value-msgpack") {
            // State update signal
            const signal: StateSignal = {
              type: "state",
              id: cmdId || "",
              data: parts[4] || "", // MessagePack base64
              timestamp,
            };
            enqueueSignal(signal);
            setStateVersion((v) => v + 1);
          } else if (subtype === "set-value") {
            // Legacy JSON support - also enqueue as state signal
            const signal: StateSignal = {
              type: "state",
              id: cmdId || "",
              data: parts.slice(4).join("|") || "{}",
              timestamp,
            };
            enqueueSignal(signal);
            setStateVersion((v) => v + 1);
          } else if (subtype === "dialog") {
            // Dialog signal - narrative text
            // Format: ui|dialog|targetPlayer|speaker|message
            const signal: DialogSignal = {
              type: "dialog",
              id: cmdId || "",
              targetPlayer: parts[3] || "p1",
              speaker: parts[4] || "System",
              message: parts.slice(5).join("|") || "", // Join remaining parts (message might contain |)
              timestamp,
            };
            enqueueSignal(signal);
          }
          break;
        }

        case "prompt": {
          const signal: PromptSignal = {
            type: "prompt",
            id: parts[1] || "",
            question: parts[3] || "",
            buttons: parts.slice(4),
            timestamp,
          };
          enqueueSignal(signal);
          break;
        }

        case "pick": {
          const signal: PickSignal = {
            type: "pick",
            id: parts[1] || "",
            question: parts[3] || "",
            options: parts.slice(5),
            skipable: parts[4] === "1",
            timestamp,
          };
          enqueueSignal(signal);
          break;
        }

        case "attack": {
          // Attack selection prompt (NOT animation - that comes via cue later)
          // Format: attack|cmdId
          const signal: AttackSignal = {
            type: "attack",
            id: parts[1] || "",
            timestamp,
          };
          enqueueSignal(signal);
          break;
        }

        case "cue": {
          const signal: CueSignal = {
            type: "cue",
            id: parts[1] || "",
            cue: parts[2] || "",
            params: parts.slice(3),
            timestamp,
          };
          enqueueSignal(signal);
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
    if (currentPrompt && currentPrompt.type === "pick") {
      const option = `hand-${slot}`;
      if (currentPrompt.options.includes(option)) {
        handlePromptResponse(option);
        setSelectedCardSlot(undefined);
        return;
      }
    }

    // Otherwise, just select the card visually
    setSelectedCardSlot(slot === selectedCardSlot ? undefined : slot);
  };

  const handlePromptResponse = (response: string) => {
    if (!client || !currentPrompt) return;

    if (currentPrompt.type === "attack") {
      client.send({
        type: "attack",
        data: `attack:${currentPrompt.id}:${myPlayerKey}:${response}`,
      });
    } else if (currentPrompt.type === "pick") {
      client.send({
        type: "report",
        data: `report:${currentPrompt.id}:${response}`,
      });
    } else {
      client.send({
        type: "report",
        data: `report:${currentPrompt.id}:${response}`,
      });
    }

    // Call onRespond to continue queue processing
    if (currentPrompt.onRespond) {
      currentPrompt.onRespond();
    }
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
            zoneRefs={[
              zones["p2-hand-1"],
              zones["p2-hand-2"],
              zones["p2-hand-3"],
              zones["p2-hand-4"],
            ]}
            deckRef={zones["p2-deck"]}
            trashRef={zones["p2-trash"]}
            hidingZones={hidingZones}
            playerKey="p2"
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
            activeRef={zones["p1-active"]}
            supportRef={zones["p1-support"]}
            dpRef={zones["p1-dp"]}
            hidingZones={hidingZones}
            playerKey="p1"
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
            activeRef={zones["p2-active"]}
            supportRef={zones["p2-support"]}
            dpRef={zones["p2-dp"]}
            hidingZones={hidingZones}
            playerKey="p2"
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
            prompt={currentPrompt}
            onPromptResponse={handlePromptResponse}
            activeDigimonName={myPlayer.activeDigimon.name}
            zoneRefs={[
              zones["p1-hand-1"],
              zones["p1-hand-2"],
              zones["p1-hand-3"],
              zones["p1-hand-4"],
            ]}
            deckRef={zones["p1-deck"]}
            trashRef={zones["p1-trash"]}
            hidingZones={hidingZones}
            playerKey="p1"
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
      {currentPrompt && (
        <PromptDialog
          prompt={currentPrompt}
          handCards={myPlayer.handCards}
          attackInfo={
            currentPrompt.type === "attack"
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

      {/* Dialog Box for narrative text */}
      {currentDialog && (
        <DialogBox
          speaker={currentDialog.speaker}
          message={currentDialog.message}
          onClose={currentDialog.onClose}
        />
      )}
    </div>
  );
}

/**
 * BattleArena - Wrapper component that provides SignalQueueProvider
 */
export function BattleArena(props: Props) {
  return (
    <SignalQueueProvider>
      <BattleArenaInner {...props} />
    </SignalQueueProvider>
  );
}
