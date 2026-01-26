import type { ElysiaWS } from "elysia/ws";
import { battleManager } from "@game/BattleManager";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";
import type { BattleMessagePayload } from "@plugins/websocketBattle";

/**
 * Handle WebSocket connection open
 */
export function handleBattleOpen(ws: ElysiaWS): void {}

/**
 * Handle incoming battle WebSocket messages
 */
export async function handleBattleMessage(
  ws: ElysiaWS,
  message: BattleMessagePayload,
): Promise<void> {
  try {
    switch (message.type) {
      case "connect": {
        // Connect player to their battle
        const { roomId, playerId } = message;
        const socketId = ws.id; // Get stable socket ID

        // Check if battle already exists, if not we need to create it
        let battle = battleManager.getBattle(roomId);

        if (!battle) {
          // Battle doesn't exist yet - need to fetch room data and create it
          // For now, just send error - battle should be created when both players are ready
        } else {
          // Battle exists - connect player's WebSocket to battle using socket ID
          battleManager.connectPlayer(socketId, playerId, roomId, ws);
        }

        ws.send({
          type: "connected",
          socketId, // Inform client of their socket ID
          message: "Successfully connected to battle",
          battleId: roomId,
        });
        break;
      }

      case "player_ready": {
        // Mark player as ready
        const { socketId, roomId, playerId } = message;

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
            room.player2.displayName,
          );
        }

        // Connect this player's WebSocket to the battle if not already connected
        const state = battle.getState();
        const isPlayer1 = state.player1.playerId === playerId;
        const isPlayer2 = state.player2.playerId === playerId;

        if (
          (isPlayer1 && !state.player1.ws) ||
          (isPlayer2 && !state.player2.ws)
        ) {
          battleManager.connectPlayer(socketId, playerId, roomId, ws);
        }

        // Mark player as ready
        const bothReady = battleManager.setPlayerReady(roomId, playerId);

        if (bothReady) {
          // both_ready notification is sent from checkBothPlayersConnected() in BattleGame
          // TODO: Update room status to "in_progress" in database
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
        const { roomId, playerId, selectedOption } = message;

        // Look up battle by roomId (more reliable than WebSocket reference)
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleTurnSelection(selectedOption);
        break;
      }

      case "in_battle_ready": {
        // Handle in-battle ready signal from player
        const { roomId, playerId } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.setPlayerInBattleReady(playerId);
        break;
      }

      case "mulligan_response": {
        // Handle mulligan response from player
        const { roomId, playerId, choice } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleMulliganResponse(playerId, choice);
        break;
      }

      case "active_digimon_selected": {
        // Handle active Digimon selection from player
        const { roomId, playerId, handSlot } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleActiveDigimonSelection(playerId, handSlot);
        break;
      }

      case "preparation_response": {
        // Handle preparation phase confirmation response from player
        const { roomId, playerId, endPreparation } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handlePreparationResponse(playerId, endPreparation);
        break;
      }

      case "dp_card_selected": {
        // Handle DP card selection from player
        const { roomId, playerId, handSlot } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleDPCardSelection(playerId, handSlot);
        break;
      }

      case "dp_selection_skip": {
        // Handle DP selection skip from player
        const { roomId, playerId } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleDPSelectionSkip(playerId);
        break;
      }

      case "digivolve_option_selected": {
        // Handle digivolve option selection from player
        const { roomId, playerId, handSlot } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleDigivolveOptionSelection(playerId, handSlot);
        break;
      }

      case "digivolve_option_skip": {
        // Handle digivolve option skip from player
        const { roomId, playerId } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleDigivolveOptionSkip(playerId);
        break;
      }

      case "digivolve_digimon_selected": {
        // Handle digivolve digimon selection from player
        const { roomId, playerId, handSlot, activeSlot } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleDigivolveDigimonSelection(playerId, handSlot, activeSlot);
        break;
      }

      case "digivolve_digimon_skip": {
        // Handle digivolve digimon skip from player
        const { roomId, playerId } = message;

        // Look up battle by roomId
        const battle = battleManager.getBattle(roomId);

        if (!battle) {
          console.error(`❌ Battle not found for room ${roomId}`);
          ws.send({
            type: "error",
            message: "Battle not found",
          });
          return;
        }

        battle.handleDigivolveDigimonSkip(playerId);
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
export async function handleBattleDisconnect(ws: ElysiaWS): Promise<void> {
  await battleManager.handleDisconnect(ws.id); // Use socket ID for disconnect
}
