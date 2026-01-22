/**
 * Lobby action
 * Connects to lobby WebSocket using EdenTreaty and handles presence
 * Uses event-driven architecture to trigger workflows
 */

import { flow, type ActionFlow } from "../ActionFlow";
import type { MockPlayerContext } from "./types";
import type { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

/**
 * Lobby event handlers
 * When WebSocket events are received, trigger workflow handlers
 */
export interface LobbyEventHandlers {
  onChallengeReceived?: (ctx: MockPlayerContext) => Promise<void>;
  onChallengeAccepted?: (ctx: MockPlayerContext, challengedId: string) => Promise<void>;
  onRoomReady?: (ctx: MockPlayerContext) => Promise<void>;
}

/**
 * Create lobby connection flow
 * Connects to WebSocket and sets up event-driven message handlers
 *
 * @param eden - EdenTreaty client instance
 * @param handlers - Event handlers that trigger workflows
 */
export function createLobbyFlow(
  eden: ReturnType<typeof treaty<App>>,
  handlers: LobbyEventHandlers = {},
): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("🚪 Entering lobby...")
    .step(async (ctx) => {
      console.log("   Connecting to lobby WebSocket...");

      return new Promise<MockPlayerContext>((resolve, reject) => {
        // Connect using Eden Treaty WebSocket (fully typed!)
        const lobby = eden.ws.lobby.subscribe({});

        // Setup message handlers (event-driven!)
        lobby.subscribe((msg) => {
          // Extract data from MessageEvent wrapper
          const { data: message } = msg;

          console.log(`📥 Lobby message: ${message.type}`);

          switch (message.type) {
            case "connected":
              ctx.socketId = message.socketId;
              console.log(`   ✅ Socket ID assigned: ${message.socketId}`);
              break;

            case "players_list":
              ctx.playersInLobby = message.players.filter(
                (p) => p.playerId !== ctx.playerId,
              );
              console.log(`   Players in lobby: ${ctx.playersInLobby.length}`);
              if (ctx.playersInLobby.length > 0) {
                console.log(
                  `   Players: ${ctx.playersInLobby.map((p) => p.displayName).join(", ")}`,
                );
              }
              break;

            case "player_joined":
              if (message.player.playerId !== ctx.playerId) {
                ctx.playersInLobby.push(message.player);
                console.log(`   ➕ Player joined: ${message.player.displayName}`);
              }
              break;

            case "player_left":
              ctx.playersInLobby = ctx.playersInLobby.filter(
                (p) => p.playerId !== message.playerId,
              );
              console.log(`   ➖ Player left: ${message.playerId}`);
              break;

            case "challenge_received":
              ctx.challenged = true;
              ctx.challengerId = message.challengerId;
              ctx.challengerName = message.challengerName;
              ctx.challengerSocketId = message.challengerSocketId; // Store for response routing
              console.log(
                `   🎯 Challenge received from ${message.challengerName}`,
              );

              // Trigger challenge workflow handler
              if (handlers.onChallengeReceived) {
                handlers.onChallengeReceived(ctx).catch((error) => {
                  console.error("❌ Challenge handler error:", error);
                });
              }
              break;

            case "challenge_accepted":
              console.log(`   ✅ Challenge accepted by opponent!`);

              // Trigger challenge accepted handler (for active mode - creates room)
              if (handlers.onChallengeAccepted) {
                handlers.onChallengeAccepted(ctx, message.challengedId).catch((error) => {
                  console.error("❌ Challenge accepted handler error:", error);
                });
              }
              break;

            case "room_ready":
              ctx.roomId = message.roomId;
              console.log(`   🎮 Battle room ready: ${ctx.roomId}`);

              // Trigger room ready workflow handler
              if (handlers.onRoomReady) {
                handlers.onRoomReady(ctx).catch((error) => {
                  console.error("❌ Room ready handler error:", error);
                });
              }
              break;

            case "pong":
              // Heartbeat response
              break;

            default:
              console.log(`   📦 ${message.type}:`, message);
          }
        });

        // Handle connection open
        lobby.on("open", () => {
          console.log("   ✅ Lobby WebSocket connected");

          // Send join message
          lobby.send({
            type: "join",
            playerId: ctx.playerId!,
            displayName: ctx.displayName!,
          });

          // Mutate context in place (class instance)
          ctx.lobbyWs = lobby;
          ctx.lobbyConnected = true;

          resolve(ctx);
        });

        // Handle connection errors
        lobby.on("error", (error) => {
          console.error("   ❌ Lobby WebSocket error:", error);
          reject(new Error("Failed to connect to lobby"));
        });

        // Handle connection close
        lobby.on("close", () => {
          console.log("   🔌 Lobby WebSocket disconnected");
          ctx.lobbyConnected = false;
        });
      });
    })
    .delay(1000)
    .log((ctx) => `✅ Connected to lobby (${ctx.tendency} mode)`);
}
