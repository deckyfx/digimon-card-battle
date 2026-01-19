import type { Cookie } from "elysia";
import { db, users } from "@src/db";
import { eq } from "drizzle-orm";
import Config from "@src/Config";
import type { JWT } from "./isAuthenticated";
import { checkAuth } from "./auth-guard";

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
  cookie: Record<string, Cookie<unknown>>;
  redirect: (url: string) => Response;
}) {
  // First check if user is authenticated
  const authUser = await checkAuth(jwt, cookie);

  if (!authUser) {
    return redirect(`${Config.PUBLIC_ROUTE}/signin`);
  }

  // Check if user is admin
  const user = await db
    .select()
    .from(users)
    .where(eq(users.id, authUser.id))
    .limit(1);

  if (!user[0] || !user[0].isAdmin) {
    // Not an admin, redirect to game home
    return redirect(Config.FRONTEND_ROUTE);
  }

  // User is authenticated and is admin, allow access
  return;
}
