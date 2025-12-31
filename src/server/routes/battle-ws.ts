import { Elysia } from "elysia";
import { db, battleLobbies, players } from "../../db";
import { eq } from "drizzle-orm";
import {
  BattleState,
  createBattle,
  getBattle,
  removeBattle,
  type BattleStateData,
  type ServerMessage,
  type ClientMessage,
} from "../battle/BattleState";

/**
 * WebSocket connection data stored per client
 */
interface WSClientData {
  battleId: string | null;
  playerId: string | null;
}

/**
 * Track connected clients per battle
 * Map<battleId, Map<playerId, WebSocket>>
 */
const battleConnections = new Map<string, Map<string, any>>();

/**
 * Broadcast message to all clients in a battle
 */
function broadcastToBattle(battleId: string, message: ServerMessage, excludePlayerId?: string) {
  const clients = battleConnections.get(battleId);
  if (!clients) return;

  const messageStr = JSON.stringify(message);
  for (const [playerId, ws] of clients) {
    if (playerId !== excludePlayerId) {
      try {
        ws.send(messageStr);
      } catch (err) {
        console.error(`[Battle ${battleId}] Failed to send to player ${playerId}:`, err);
      }
    }
  }
}

/**
 * Send message to a specific client in a battle
 */
function sendToClient(battleId: string, playerId: string, message: ServerMessage) {
  const clients = battleConnections.get(battleId);
  if (!clients) return;

  const ws = clients.get(playerId);
  if (ws) {
    try {
      ws.send(JSON.stringify(message));
    } catch (err) {
      console.error(`[Battle ${battleId}] Failed to send to player ${playerId}:`, err);
    }
  }
}

/**
 * Get lobby info for battle initialization
 */
async function getLobbyForBattle(battleId: string) {
  const lobby = await db.query.battleLobbies.findFirst({
    where: eq(battleLobbies.battleId, battleId),
    with: {
      host: true,
      guest: true,
    },
  });

  return lobby;
}

/**
 * Battle WebSocket routes
 */
export const battleWsRoutes = new Elysia().ws("/ws/battle", {
  open(ws) {
    // Initialize client data
    (ws.data as any).clientData = {
      battleId: null,
      playerId: null,
    } as WSClientData;
  },

  async message(ws, message: any) {
    const clientData = (ws.data as any).clientData as WSClientData;

    try {
      const msg: ClientMessage =
        typeof message === "string" ? JSON.parse(message) : message;

      switch (msg.type) {
        case "join_battle": {
          const { battleId, playerId } = msg;

          console.log(`[Battle WS] Player ${playerId} joining battle ${battleId}`);

          // Verify the lobby/battle exists
          const lobby = await getLobbyForBattle(battleId);

          if (!lobby) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          if (lobby.hostPlayerId !== playerId && lobby.guestPlayerId !== playerId) {
            ws.send(JSON.stringify({ type: "error", message: "You are not in this battle" }));
            return;
          }

          // Store client data
          clientData.battleId = battleId;
          clientData.playerId = playerId;

          // Add to battle connections
          if (!battleConnections.has(battleId)) {
            battleConnections.set(battleId, new Map());
          }
          battleConnections.get(battleId)!.set(playerId, ws);

          console.log(`[Battle WS] Player ${playerId} connected to battle ${battleId}`);

          // Check if battle already exists
          let battle = getBattle(battleId);

          // If both players are connected and battle doesn't exist, create it
          const clients = battleConnections.get(battleId)!;
          if (!battle && clients.size === 2) {
            console.log(`[Battle WS] Both players connected, initializing battle ${battleId}`);

            try {
              battle = await createBattle(
                battleId,
                lobby.hostPlayerId,
                lobby.host.name,
                lobby.guestPlayerId!,
                lobby.guest!.name,
                {
                  onStateChange: (state: BattleStateData) => {
                    // Broadcast full state to all clients
                    broadcastToBattle(battleId, { type: "battle_state", state });
                  },
                  onMessage: (targetPlayerId: string, message: ServerMessage) => {
                    // Send message to specific player
                    sendToClient(battleId, targetPlayerId, message);
                  },
                  onBroadcast: (message: ServerMessage) => {
                    // Broadcast to all players
                    broadcastToBattle(battleId, message);
                  },
                }
              );
            } catch (err) {
              console.error(`[Battle WS] Failed to initialize battle:`, err);
              ws.send(
                JSON.stringify({
                  type: "error",
                  message: err instanceof Error ? err.message : "Failed to initialize battle",
                })
              );
              return;
            }
          } else if (battle) {
            // Battle already exists, send current state to reconnecting player
            ws.send(JSON.stringify({ type: "battle_state", state: battle.getState() }));
          } else {
            // Waiting for other player
            ws.send(
              JSON.stringify({
                type: "battle_state",
                state: {
                  battleId,
                  phase: "waiting",
                  currentTurn: 1,
                  turnCount: 0,
                  player1: {
                    playerId: lobby.hostPlayerId,
                    playerName: lobby.host.name,
                    deck: [],
                    hand: [],
                    dpPile: [],
                    trash: [],
                    activeDigimon: [],
                    support: null,
                    dpTotal: 0,
                  },
                  player2: {
                    playerId: lobby.guestPlayerId,
                    playerName: lobby.guest?.name || "Opponent",
                    deck: [],
                    hand: [],
                    dpPile: [],
                    trash: [],
                    activeDigimon: [],
                    support: null,
                    dpTotal: 0,
                  },
                  winner: null,
                  winReason: null,
                },
              })
            );
          }
          break;
        }

        case "ready": {
          // Player is ready to start
          // For now, just acknowledge - battle starts automatically when both connect
          break;
        }

        case "mulligan_decision": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} mulligan decision: ${msg.keepHand ? "keep" : "redraw"}`
          );

          battle.handleMulliganDecision(clientData.playerId, msg.keepHand);
          break;
        }

        case "select_active": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} selected active: ${msg.cardId}`
          );

          battle.handleSelectActive(clientData.playerId, msg.cardId);
          break;
        }

        case "armor_digivolve_decision": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} armor digivolve decision: ${msg.accept ? "yes" : "no"}`
          );

          battle.handleArmorDigivolveDecision(clientData.playerId, msg.accept);
          break;
        }

        case "select_dp_card": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} selected DP card: ${msg.cardId || "skip"}`
          );

          battle.handleSelectDPCard(clientData.playerId, msg.cardId);
          break;
        }

        case "digivolve_decision": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} digivolve decision: ${msg.cardId || "skip"}`
          );

          battle.handleDigivolveDecision(clientData.playerId, msg.cardId);
          break;
        }

        case "end_preparation_decision": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} end preparation decision: ${msg.confirm ? "confirm" : "cancel"}`
          );

          battle.handleEndPreparationDecision(clientData.playerId, msg.confirm);
          break;
        }

        case "select_support_card": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} selected support card: ${msg.cardId || "skip"} from ${msg.cardId ? msg.source : "none"}`
          );

          battle.handleSelectSupportCard(clientData.playerId, msg.cardId, msg.source);
          break;
        }

        case "confirm_support_decision": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} support confirmation: ${msg.confirm ? "confirm" : "cancel"}`
          );

          battle.handleConfirmSupport(clientData.playerId, msg.confirm);
          break;
        }

        case "select_attack": {
          if (!clientData.battleId || !clientData.playerId) return;

          const battle = getBattle(clientData.battleId);
          if (!battle) {
            ws.send(JSON.stringify({ type: "error", message: "Battle not found" }));
            return;
          }

          console.log(
            `[Battle ${clientData.battleId}] Player ${clientData.playerId} selected attack: ${msg.attack}`
          );

          battle.handleSelectAttack(clientData.playerId, msg.attack);
          break;
        }

        default:
          ws.send(JSON.stringify({ type: "error", message: "Unknown message type" }));
      }
    } catch (err) {
      console.error("[Battle WS] Message error:", err);
      ws.send(JSON.stringify({ type: "error", message: "Invalid message format" }));
    }
  },

  async close(ws) {
    const clientData = (ws.data as any).clientData as WSClientData;

    if (clientData.battleId && clientData.playerId) {
      console.log(
        `[Battle WS] Player ${clientData.playerId} disconnected from battle ${clientData.battleId}`
      );

      // Remove from connections
      const clients = battleConnections.get(clientData.battleId);
      if (clients) {
        clients.delete(clientData.playerId);

        // If no clients left, clean up battle and lobby
        if (clients.size === 0) {
          console.log(`[Battle WS] All players disconnected from battle ${clientData.battleId}`);

          // Clean up the battle state
          removeBattle(clientData.battleId);

          // Clean up the lobby - mark as finished
          try {
            const now = new Date().toISOString();
            await db
              .update(battleLobbies)
              .set({ status: "finished", updatedAt: now })
              .where(eq(battleLobbies.battleId, clientData.battleId));
            console.log(`[Battle WS] Lobby for battle ${clientData.battleId} marked as finished`);
          } catch (err) {
            console.error(`[Battle WS] Failed to clean up lobby:`, err);
          }

          // Remove from connections map
          battleConnections.delete(clientData.battleId);
        }
      }
    }
  },
});
