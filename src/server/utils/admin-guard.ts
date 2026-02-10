import { db, users } from "@db/index";
import { eq } from "drizzle-orm";

import Config from "@src/Config";
import type { ElysiaDefaultCookie } from "@serverTypes/index";

import type { JWT } from "./isAuthenticated";
import { checkAuth } from "./auth-guard";

/**
 * Check if user is admin
 * Returns true if user is authenticated and has admin privileges
 */
export async function checkAdmin(
  jwt: JWT,
  cookie: ElysiaDefaultCookie,
): Promise<boolean> {
  // First check if user is authenticated
  const authUser = await checkAuth(jwt, cookie);

  if (!authUser) {
    return false;
  }

  // Check if user is admin
  const user = await db
    .select()
    .from(users)
    .where(eq(users.id, authUser.id))
    .limit(1);

  return user[0]?.isAdmin || false;
}

/**
 * Admin guard for admin-only routes
 * Checks authentication AND admin status
 * Redirects to home if not admin
 */
export async function adminGuard({
  jwt,
  cookie,
  redirect,
}: {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
  redirect: (url: string) => Response;
}) {
  const isAdmin = await checkAdmin(jwt, cookie);

  if (!isAdmin) {
    // Check if user is authenticated at all
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return redirect(`${Config.PUBLIC_ROUTE}/signin`);
    }

    // Not an admin, redirect to game home
    return redirect(Config.FRONTEND_ROUTE);
  }

  // User is authenticated and is admin, allow access
  return;
}
