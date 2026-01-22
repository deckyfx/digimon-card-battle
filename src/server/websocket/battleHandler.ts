import type { ElysiaWS } from "elysia/ws";
import { battleManager } from "@src/server/game/BattleManager";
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
export function handleBattleMessage(
  ws: ElysiaWS,
  message: BattleMessagePayload
): void {
  try {
    switch (message.type) {
      case "connect": {
        // Connect player to their battle
        const battle = battleManager.connectPlayer(message.playerId, ws);

        if (battle) {
          ws.send({
            type: "connected",
            message: "Successfully connected to battle",
            battleId: battle.getBattleId(),
          });
        } else {
          ws.send({
            type: "error",
            message: "No active battle found",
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
