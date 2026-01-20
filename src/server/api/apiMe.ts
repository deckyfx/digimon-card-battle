import { db, users, players } from "@src/db";
import { eq } from "drizzle-orm";
import type { JWT, JWTPayload } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";
import type { ElysiaDefaultCookie } from "@src/server/types";

/**
 * Get current user info from JWT cookie
 * Returns user and player data
 */
export const apiMe = async ({
  jwt,
  cookie,
}: {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    // Check authentication - returns properly typed JWTPayload or null
    const authUser: JWTPayload | null = await checkAuth(jwt, cookie);

    if (!authUser) {
      return {
        success: false,
        message: "Not authenticated",
        data: null,
      };
    }

    // Get full user data from database
    const user = await db
      .select({
        id: users.id,
        username: users.username,
        isAdmin: users.isAdmin,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0]) {
      // Clear the stale auth cookie since the user no longer exists
      if (cookie.auth) {
        cookie.auth.remove();
      }

      return {
        success: false,
        message: "User session expired. Please log in again.",
        data: null,
      };
    }

    // Get player data
    const player = await db
      .select()
      .from(players)
      .where(eq(players.userId, user[0].id))
      .limit(1);

    return {
      success: true,
      message: "User retrieved successfully",
      data: {
        user: user[0],
        player: player[0] || null,
      },
    };
  } catch (error) {
    console.error("Get user error:", error);
    return {
      success: false,
      message: "An error occurred",
      data: null,
    };
  }
};
