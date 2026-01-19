import type { Cookie } from "elysia";
import Config from "@src/Config";
import type { JWT, JWTPayload } from "./isAuthenticated";
import { isAuthenticated } from "./isAuthenticated";
import { castCookie } from "./cookie-types";

/**
 * Check authentication and return user or null
 * Extracts common auth checking logic
 */
export async function checkAuth(
  jwt: JWT,
  cookie: Record<string, Cookie<unknown>>,
): Promise<JWTPayload | null> {
  const authCookie = castCookie<{ auth: string }>(cookie);
  const token = authCookie.auth?.value as string | undefined;
  return await isAuthenticated(jwt, token);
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
  cookie: Record<string, Cookie<unknown>>;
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
  cookie: Record<string, Cookie<unknown>>;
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
