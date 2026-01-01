/**
 * App - Main Ink application component
 */
import React, { useState, useEffect } from "react";
import { Box, Text, useInput } from "ink";
import { BattleArena } from "./BattleArena";
import { ClientSDK } from "../ClientSDK";

interface AppProps {
  playerId: string;
  wsUrl: string;
  battleId: string;
  playerName: string;
  playerKey?: "p1" | "p2"; // Optional - will be determined by server
}

export const App: React.FC<AppProps> = ({
  playerId,
  wsUrl,
  battleId,
  playerName,
  playerKey: initialPlayerKey,
}) => {
  const [connected, setConnected] = useState(false);
  const [battleStarted, setBattleStarted] = useState(false);
  const [battleState, setBattleState] = useState<any>(null);
  const [phase, setPhase] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState<any>(null);
  const [playerKey, setPlayerKey] = useState<"p1" | "p2" | null>(initialPlayerKey || null);
  const [client] = useState(() => new ClientSDK(playerId, wsUrl, battleId));

  useEffect(() => {
    // Setup client event handlers
    client.onConnected = (data) => {
      setConnected(true);

      // Set player key from server (overrides initial prop if provided)
      if (data.playerKey) {
        setPlayerKey(data.playerKey);
      }
    };

    client.onServerCommand = (command: string) => {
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
                  return;
                }
                const { BattleStateClient } = await import(
                  "../system/battle-state"
                );
                const state = BattleStateClient.deserialize(base64Data);
                setBattleState({
                  p1: state.p1,
                  p2: state.p2,
                });
              } catch (err) {
                console.error(err);
              }
            })();
          } else if (subtype === "set-value") {
            // Legacy JSON support (for backwards compatibility)
            try {
              const jsonData = parts.slice(4).join("|") || "{}";
              const data = JSON.parse(jsonData);
              setBattleState(data);
            } catch (err) {
              console.error(err);
            }
          }
          break;
        }

        case "prompt": {
          const commandId = parts[1];
          const question = parts[3];
          const buttons = parts.slice(4);
          setPendingPrompt({ commandId, question, buttons });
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

    client.onMessage = (data) => {
      if (data.type === "battleBegin") {
        setBattleStarted(true);
      } else if (data.type === "disbanded") {
        console.log("Battle disbanded:", data.reason);
        process.exit(0);
      }
    };

    client.onDisconnected = () => {
      setConnected(false);
      console.log("Disconnected from server");
    };

    // Connect to server
    client.connect().catch((err) => {
      console.error("Failed to connect:", err);
      process.exit(1);
    });

    return () => {
      client.disconnect();
    };
  }, [client]);

  // Handle keyboard input for prompts
  useInput(
    (input) => {
      if (!pendingPrompt) return;

      if (pendingPrompt.type === "pick") {
        const num = parseInt(input);
        if (pendingPrompt.skipable && num === 0) {
          // Skip
          client.send({
            type: "report",
            data: `report:${pendingPrompt.commandId}:`,
          });
          setPendingPrompt(null);
        } else if (num >= 1 && num <= pendingPrompt.options.length) {
          const selected = pendingPrompt.options[num - 1];
          client.send({
            type: "report",
            data: `report:${pendingPrompt.commandId}:${selected}`,
          });
          setPendingPrompt(null);
        }
      } else if (pendingPrompt.type === "attack") {
        const attack = input.toLowerCase();
        if (attack === "c" || attack === "t" || attack === "x") {
          client.send({
            type: "attack",
            data: `attack:${pendingPrompt.commandId}:${playerKey}:${attack}`,
          });
          setPendingPrompt(null);
        }
      } else if (pendingPrompt.buttons) {
        const num = parseInt(input);
        if (num >= 1 && num <= pendingPrompt.buttons.length) {
          client.send({
            type: "report",
            data: `report:${pendingPrompt.commandId}:${num}`,
          });
          setPendingPrompt(null);
        }
      }
    },
    { isActive: !!pendingPrompt }
  );

  if (!connected) {
    return (
      <Box padding={1}>
        <Text color="yellow">Connecting to server...</Text>
      </Box>
    );
  }

  if (!battleStarted || !battleState || !playerKey) {
    return (
      <Box padding={1}>
        <Text color="green">Connected! Waiting for battle to start...</Text>
      </Box>
    );
  }

  return (
    <BattleArena
      p1Name={battleState.p1.name || "Player 1"}
      p2Name={battleState.p2.name || "Player 2"}
      p1DeckName={battleState.p1.deckName || "Deck 1"}
      p2DeckName={battleState.p2.deckName || "Deck 2"}
      battleState={battleState}
      phase={phase}
      playerKey={playerKey}
      pendingPrompt={pendingPrompt}
    />
  );
};
