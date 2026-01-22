import type { ElysiaWS } from "elysia/ws";
import { battleManager } from "@src/server/game/BattleManager";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";
import type { BattleMessagePayload } from "@plugins/websocketBattle";

/**
 * Handle WebSocket connection open
 */
export function handleBattleOpen(ws: ElysiaWS): void {
  console.log("🔌 Battle WebSocket connection opened");
}

/**
 * Handle incoming battle WebSocket messages
 */
export async function handleBattleMessage(
  ws: ElysiaWS,
  message: BattleMessagePayload
): Promise<void> {
  try {
    switch (message.type) {
      case "connect": {
        // Connect player to their battle
        const { roomId, playerId } = message;

        // Check if battle already exists, if not we need to create it
        let battle = battleManager.getBattle(roomId);

        if (!battle) {
          // Battle doesn't exist yet - need to fetch room data and create it
          // For now, just send error - battle should be created when both players are ready
          console.log(`⏳ Battle not created yet for room ${roomId}, waiting for player_ready`);
        } else {
          // Battle exists - connect player's WebSocket to battle
          battleManager.connectPlayer(playerId, ws);
        }

        ws.send({
          type: "connected",
          message: "Successfully connected to battle",
          battleId: roomId,
        });
        break;
      }

      case "player_ready": {
        // Mark player as ready
        const { roomId, playerId } = message;

        // Check if battle exists, if not create it when both players are ready
        let battle = battleManager.getBattle(roomId);

        if (!battle) {
          // Battle doesn't exist yet - fetch room data and create battle
          const room = await BattleRoomStore.getRoomById(roomId);

          if (!room) {
            ws.send({
              type: "error",
              message: `Battle room not found: ${roomId}`,
            });
            return;
          }

          // Create battle instance
          battle = battleManager.createBattleForRoom(
            roomId,
            room.player1Id,
            room.player1.displayName,
            room.player2Id,
            room.player2.displayName
          );

          console.log(`✅ Battle instance created for room ${roomId}`);
        }

        // Connect this player's WebSocket to the battle if not already connected
        const state = battle.getState();
        const isPlayer1 = state.player1.playerId === playerId;
        const isPlayer2 = state.player2.playerId === playerId;

        if ((isPlayer1 && !state.player1.ws) || (isPlayer2 && !state.player2.ws)) {
          battleManager.connectPlayer(playerId, ws);
        }

        // Mark player as ready
        const bothReady = battleManager.setPlayerReady(roomId, playerId);

        if (bothReady) {
          // Both players ready - notify both and start game
          // Re-fetch state in case it changed
          const updatedState = battle.getState();

          // Send both_ready to both players
          if (updatedState.player1.ws) {
            updatedState.player1.ws.send({
              type: "both_ready",
              message: "Both players ready - starting game!",
              roomId,
            });
          }
          if (updatedState.player2.ws) {
            updatedState.player2.ws.send({
              type: "both_ready",
              message: "Both players ready - starting game!",
              roomId,
            });
          }

          // TODO: Update room status to "in_progress" in database
          console.log(`🎮 Starting game for room ${roomId}`);
        } else {
          // Only one player ready - send waiting message
          ws.send({
            type: "waiting_for_opponent",
            message: "Waiting for opponent to be ready...",
          });
        }
        break;
      }

      case "turn_selection": {
        // Handle turn selection from challenged player
        const battle = battleManager.getBattleByWs(ws);

        if (!battle) {
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleTurnSelection(message.selectedOption);
        break;
      }

      case "ping": {
        ws.send({ type: "pong" });
        break;
      }

      default: {
        console.warn("Unknown battle message type:", message);
        ws.send({
          type: "error",
          message: "Unknown message type",
        });
      }
    }
  } catch (error) {
    console.error("Battle WebSocket error:", error);
    ws.send({
      type: "error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

/**
 * Handle WebSocket disconnection
 */
export function handleBattleDisconnect(ws: ElysiaWS): void {
  console.log("🔌 Battle WebSocket connection closed");
  battleManager.handleDisconnect(ws);
}
