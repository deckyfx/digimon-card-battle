import { db, players } from "@src/db";
import { eq } from "drizzle-orm";
import { checkAuth } from "@utils/auth-guard";
import { ForbiddenError, UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t } from "elysia";

/**
 * Update player display name
 * Players can only update their own display name
 */
export const apiUpdatePlayer = async (
  { jwt, cookie, params, body }: ElysiaAuthContext & {
    params: { id: string };
    body: { displayName: string };
  },
) => {
  try {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    // Get the player to verify ownership
    const player = await db
      .select()
      .from(players)
      .where(eq(players.id, params.id))
      .limit(1);

    if (!player[0]) {
      return {
        success: false,
        message: "Player not found",
        data: null,
      };
    }

    // Verify the player belongs to the authenticated user
    if (player[0].userId !== authUser.id) {
      throw new ForbiddenError("You can only update your own profile");
    }

    // Update the display name
    await db
      .update(players)
      .set({ displayName: body.displayName })
      .where(eq(players.id, params.id));

    // Fetch updated player data
    const updatedPlayer = await db
      .select()
      .from(players)
      .where(eq(players.id, params.id))
      .limit(1);

    return {
      success: true,
      message: "Display name updated successfully",
      data: updatedPlayer[0],
    };
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
      throw error;
    }

    console.error("Update player error:", error);
    return {
      success: false,
      message: "Failed to update display name",
      data: null,
    };
  }
};

/**
 * Schema for updating player
 */
export const apiUpdatePlayerSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    displayName: t.String({ minLength: 1, maxLength: 50 }),
  }),
};
