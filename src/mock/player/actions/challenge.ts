/**
 * Challenge actions
 * Handles accepting/sending challenges via event-driven workflows
 */

import { flow, type ActionFlow } from "../ActionFlow";
import type { MockPlayerContext } from "./types";
import type { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

/**
 * Accept challenge workflow
 * Sends challenge_response to accept the challenge
 * Called when "challenge_received" event is received
 */
export function createAcceptChallengeWorkflow(): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log((ctx) => `✅ Accepting challenge from ${ctx.challengerName}`)
    .step((ctx) => {
      if (ctx.lobbyWs && ctx.challengerId && ctx.socketId && ctx.challengerSocketId) {
        ctx.lobbyWs.send({
          type: "challenge_response",
          socketId: ctx.socketId, // Our socket ID (responder)
          challengerSocketId: ctx.challengerSocketId, // Challenger's socket ID for direct routing
          targetId: ctx.playerId!,
          targetName: ctx.displayName!,
          accepted: true,
        });
        console.log("   📤 Sent challenge_response (accepted: true)");
      }
      return ctx;
    })
    .log("⏳ Waiting for room creation...");
}

/**
 * Passive challenge flow (no longer uses .waitFor - stays open for events)
 * Just logs that we're in passive mode and waiting
 */
export function createPassiveChallengeFlow(): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("😴 Passive mode: Waiting for challenges...")
    .log("   (Will auto-accept when challenge is received)")
    .delay(1000); // Just a small delay, then flow completes but WS handlers remain active
}

/**
 * Active challenge flow
 * Actively challenges other players in lobby
 * Waits for players to join, then challenges the first available player
 */
export function createActiveChallengeFlow(): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("🎯 Active mode: Looking for opponents...")
    .log("   (Waiting for players to join lobby...)")
    .waitFor(
      (ctx) => ctx.playersInLobby.length > 0,
      1000, // check every 1s
      300000 // timeout after 5 minutes
    )
    .log((ctx) => {
      const playerNames = ctx.playersInLobby.map((p) => p.displayName).join(", ");
      return `   Found ${ctx.playersInLobby.length} player(s): ${playerNames}`;
    })
    .step((ctx) => {
      // Challenge the first player in the lobby
      const target = ctx.playersInLobby[0];

      if (ctx.lobbyWs && target && ctx.socketId) {
        console.log(`   🎯 Challenging ${target.displayName}...`);

        ctx.lobbyWs.send({
          type: "challenge",
          socketId: ctx.socketId, // Our socket ID for routing
          challengerId: ctx.playerId!,
          challengerName: ctx.displayName!,
          targetPlayerId: target.playerId, // Target by player ID
          targetName: target.displayName,
        });

        console.log(`   📤 Sent challenge to ${target.displayName}`);
      }

      return ctx;
    })
    .log("⏳ Waiting for challenge response...");
}

/**
 * Create battle room workflow
 * Called when "challenge_accepted" event is received (active mode only)
 * Creates the battle room via HTTP POST and notifies both players
 *
 * @param eden - EdenTreaty client instance
 * @param authCookieRef - Mutable reference containing auth cookie
 * @param opponentId - ID of the opponent (challenged player)
 */
export function createBattleRoomWorkflow(
  eden: ReturnType<typeof treaty<App>>,
  authCookieRef: { value: string },
  opponentId: string
): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("📝 Challenge accepted! Creating battle room...")
    .step(async (ctx) => {
      // Create battle room via HTTP POST
      const { data, error } = await eden.api.battle.rooms.post(
        {
          opponentId,
        },
        {
          headers: {
            Cookie: authCookieRef.value,
          },
        }
      );

      if (error) {
        console.error(`   ❌ Failed to create room: ${error.status}`);
        throw new Error("Failed to create battle room");
      }

      if (!data || !data.success) {
        console.error(`   ❌ Failed to create room: ${data?.message}`);
        throw new Error("Failed to create battle room");
      }

      if (!("data" in data) || !data.data) {
        throw new Error("Invalid response from room creation");
      }

      const roomId = data.data.roomId;
      console.log(`   ✅ Battle room created: ${roomId}`);

      // Store room ID in context
      ctx.roomId = roomId;

      // Notify both players via WebSocket that room is ready
      if (ctx.lobbyWs && ctx.playerId && ctx.socketId) {
        ctx.lobbyWs.send({
          type: "notify_room_ready",
          socketId: ctx.socketId, // Our socket ID for routing
          roomId,
          challengerId: ctx.playerId,
          challengedId: opponentId,
        });

        console.log(`   📤 Notified both players that room is ready`);
      }

      return ctx;
    })
    .log((ctx) => `🎮 Battle room ready: ${ctx.roomId}`);
}
