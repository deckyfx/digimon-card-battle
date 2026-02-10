import type { JWT, JWTPayload } from "@utils/isAuthenticated";
import { checkAuth } from "@utils/auth-guard";
import type { ElysiaDefaultCookie } from "@serverTypes/index";
import { UserStore } from "@dbstore/UserStore";
import { tryError } from "@utils/tryError";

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
  const [result, error] = await tryError(async () => {
    // Check authentication - returns properly typed JWTPayload or null
    const authUser: JWTPayload | null = await checkAuth(jwt, cookie);

    if (!authUser) {
      return {
        success: false,
        message: "Not authenticated",
        data: null,
      };
    }

    // Get user with player data using UserStore
    const userWithPlayer = await UserStore.getUserWithPlayer(authUser.id);

    if (!userWithPlayer) {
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

    return {
      success: true,
      message: "User retrieved successfully",
      data: {
        user: {
          id: userWithPlayer.id,
          username: userWithPlayer.username,
          isAdmin: userWithPlayer.isAdmin,
          createdAt: userWithPlayer.createdAt,
        },
        player: userWithPlayer.player,
      },
    };
  });

  if (error) {
    console.error("Get user error:", error);
    return {
      success: false,
      message: "An error occurred",
      data: null,
    };
  }

  return result;
};
