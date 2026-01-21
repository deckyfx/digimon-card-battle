import Config from "@src/Config";
import type { ElysiaDefaultCookie } from "@serverTypes/index";

import type { JWT, JWTPayload } from "./isAuthenticated";
import { isAuthenticated } from "./isAuthenticated";
import { castCookie } from "./cookie-types";
import { UserStore } from "@dbstore/UserStore";
import { UnauthorizedError } from "./errors";

/**
 * Check authentication and return user or null
 * Extracts common auth checking logic
 * Also checks if user is banned
 */
export async function checkAuth(
  jwt: JWT,
  cookie: ElysiaDefaultCookie,
): Promise<JWTPayload | null> {
  const authCookie = castCookie<{ auth: string }>(cookie);
  const token = authCookie.auth?.value as string | undefined;
  const jwtPayload = await isAuthenticated(jwt, token);

  if (!jwtPayload) {
    return null;
  }

  // Check if user is banned
  const userWithPlayer = await UserStore.getUserWithPlayer(jwtPayload.id);
  if (userWithPlayer?.player.isBanned) {
    const bannedUntil = userWithPlayer.player.bannedUntil;
    const reason = userWithPlayer.player.bannedReason || "No reason provided";

    let banMessage = `Your account has been banned. Reason: ${reason}`;

    if (bannedUntil) {
      const untilDate = bannedUntil instanceof Date ? bannedUntil : new Date(bannedUntil);
      const now = new Date();

      if (untilDate > now) {
        banMessage += ` (Until: ${untilDate.toLocaleDateString()})`;
      } else {
        // Ban has expired but not yet cleared
        banMessage = "Your account ban has expired. Please contact an administrator.";
      }
    } else {
      banMessage += " (Permanent)";
    }

    throw new UnauthorizedError(banMessage);
  }

  return jwtPayload;
}

/**
 * Auth guard for protected routes
 * Redirects to signin if not authenticated
 */
export async function authGuard({
  jwt,
  cookie,
  redirect,
}: {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
  redirect: (url: string) => Response;
}) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    return redirect(`${Config.PUBLIC_ROUTE}/signin`);
  }

  // User is authenticated, allow access
  return;
}

/**
 * Guest guard for public routes (signin/signup pages)
 * Redirects to game if already authenticated
 */
export async function guestGuard({
  jwt,
  cookie,
  redirect,
}: {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
  redirect: (url: string) => Response;
}) {
  const user = await checkAuth(jwt, cookie);

  if (user) {
    // User is already authenticated, redirect to game
    return redirect(Config.FRONTEND_ROUTE);
  }

  // User is not authenticated, allow access to public pages
  return;
}
