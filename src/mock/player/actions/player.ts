/**
 * Player info action
 * Fetches player info from /api/me endpoint
 */

import { flow, type ActionFlow } from "../ActionFlow";
import type { MockPlayerContext } from "./types";
import type { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

/**
 * Fetch player info flow
 * Gets player ID (UUID) and displayName from /api/me
 *
 * @param eden - EdenTreaty client instance
 * @param authCookieRef - Mutable reference containing auth cookie
 */
export function createFetchPlayerInfoFlow(
  eden: ReturnType<typeof treaty<App>>,
  authCookieRef: { value: string }
): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("🎮 Fetching player info...")
    .step(async (ctx) => {
      // Get player info from /api/me using auth cookie
      const { data, error } = await eden.api.me.get({
        headers: {
          Cookie: authCookieRef.value,
        },
      });

      if (error) {
        console.error(`   ❌ Failed to fetch player info: ${error.status}`);
        throw new Error("Failed to fetch player info");
      }

      if (!data || !data.success) {
        console.error(`   ❌ Failed to fetch player info: ${data?.message}`);
        throw new Error("Failed to fetch player info");
      }

      // Type guard to ensure data.data exists
      if (!("data" in data) || !data.data) {
        throw new Error("Invalid response structure from /api/me");
      }

      // Mutate context with PLAYER ID (UUID), not user ID (number)
      ctx.playerId = data.data.player.id;
      ctx.displayName = data.data.player.displayName;

      console.log(`   ✅ Player: ${ctx.displayName} (ID: ${ctx.playerId})`);

      return ctx;
    });
}
