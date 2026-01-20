import type { ElysiaDefaultCookie } from "@src/server/types";
import { t, type Cookie } from "elysia";
import { db, users, players } from "@src/db";
import { eq } from "drizzle-orm";
import type { JWT } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";

/**
 * GET /api/players - List all players
 * Admin only
 */
export const apiGetPlayers = async ({
  jwt,
  cookie,
}: {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Check if user is admin
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0] || !user[0].isAdmin) {
      return { success: false, message: "Not authorized", data: null };
    }

    // Get all players
    const allPlayers = await db.select().from(players);

    return {
      success: true,
      message: "Players retrieved successfully",
      data: allPlayers,
    };
  } catch (error) {
    console.error("Get players error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * PUT /api/players/:id - Update player
 * Admin only
 */
export const apiUpdatePlayerSchema = {
  body: t.Object({
    name: t.Optional(t.String()),
    displayName: t.Optional(t.String()),
    winCount: t.Optional(t.Number()),
    loseCount: t.Optional(t.Number()),
  }),
  params: t.Object({
    id: t.String(),
  }),
};

type UpdatePlayerBody = typeof apiUpdatePlayerSchema.body.static;
type UpdatePlayerParams = typeof apiUpdatePlayerSchema.params.static;

export const apiUpdatePlayer = async ({
  body,
  params,
  jwt,
  cookie,
}: {
  body: UpdatePlayerBody;
  params: UpdatePlayerParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Check if user is admin
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0] || !user[0].isAdmin) {
      return { success: false, message: "Not authorized", data: null };
    }

    // Update player
    const updated = await db
      .update(players)
      .set({
        ...(body.name && { name: body.name }),
        ...(body.displayName && { displayName: body.displayName }),
        ...(body.winCount !== undefined && { winCount: body.winCount }),
        ...(body.loseCount !== undefined && { loseCount: body.loseCount }),
        updatedAt: new Date(),
      })
      .where(eq(players.id, params.id))
      .returning();

    if (!updated[0]) {
      return { success: false, message: "Player not found", data: null };
    }

    return {
      success: true,
      message: "Player updated successfully",
      data: updated[0],
    };
  } catch (error) {
    console.error("Update player error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * DELETE /api/players/:id - Delete player
 * Admin only
 */
export const apiDeletePlayerSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

type DeletePlayerParams = typeof apiDeletePlayerSchema.params.static;

export const apiDeletePlayer = async ({
  params,
  jwt,
  cookie,
}: {
  params: DeletePlayerParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Check if user is admin
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0] || !user[0].isAdmin) {
      return { success: false, message: "Not authorized", data: null };
    }

    // Delete player
    const deleted = await db
      .delete(players)
      .where(eq(players.id, params.id))
      .returning({ id: players.id });

    if (!deleted[0]) {
      return { success: false, message: "Player not found", data: null };
    }

    return {
      success: true,
      message: "Player deleted successfully",
      data: deleted[0],
    };
  } catch (error) {
    console.error("Delete player error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};
