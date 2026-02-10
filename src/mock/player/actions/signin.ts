/**
 * Signin action
 * Authenticates user and fetches player info
 */

import { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";
import { flow, type ActionFlow } from "../ActionFlow";
import type { MockPlayerContext } from "./types";
import { createFetchPlayerInfoFlow } from "./player";

/**
 * Create signin flow
 * Authenticates using EdenTreaty and stores JWT cookie
 *
 * @param eden - EdenTreaty client instance
 * @param authCookieRef - Object to store auth cookie (mutable reference)
 */
export function createSigninFlow(
  eden: ReturnType<typeof treaty<App>>,
  authCookieRef: { value: string }
): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("📝 Signing in...")
    .step(async (ctx) => {
      // Use EdenTreaty for type-safe API call
      const result = await eden.api.auth.signin.post({
        username: ctx.username,
        password: ctx.password,
      });

      const { data, error, response } = result;

      if (error) {
        const errorMsg = error.value
          ? JSON.stringify(error.value, null, 2)
          : error.status
          ? `HTTP ${error.status}`
          : "Connection failed";
        throw new Error(`Signin failed: ${errorMsg}`);
      }

      if (!data) {
        throw new Error("Signin failed: No response data");
      }

      if (!data.success || !("data" in data)) {
        throw new Error(`Signin failed: ${data.message}`);
      }

      // Extract and store JWT cookie for authenticated requests
      if (response?.headers) {
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) {
          // Extract just the cookie value (before first semicolon)
          authCookieRef.value = setCookie.split(";")[0] || "";
          console.log(`   🍪 Cookie stored for authenticated requests`);
        }
      }

      // TypeScript now knows data has .data property
      console.log(`   ✅ Signed in as ${data.data.username}`);

      return ctx;
    })
    .step((ctx) => createFetchPlayerInfoFlow(eden, authCookieRef).execute(ctx));
}
