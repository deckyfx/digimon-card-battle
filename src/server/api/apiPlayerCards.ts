import type { ElysiaDefaultCookie } from "@src/server/types";
import { t, type Cookie } from "elysia";
import { db, users, playerCards } from "@src/db";
import { eq } from "drizzle-orm";
import type { JWT } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";

/**
 * GET /api/player-cards - List all player cards
 * Admin only
 */
export const apiGetPlayerCards = async ({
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

    // Get all player cards
    const allPlayerCards = await db.select().from(playerCards);

    return {
      success: true,
      message: "Player cards retrieved successfully",
      data: allPlayerCards,
    };
  } catch (error) {
    console.error("Get player cards error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * POST /api/player-cards - Create new player card
 * Admin only
 */
export const apiCreatePlayerCardSchema = {
  body: t.Object({
    playerId: t.String(),
    cardId: t.String(),
    numOwned: t.Optional(t.Number()),
  }),
};

type CreatePlayerCardBody = typeof apiCreatePlayerCardSchema.body.static;

export const apiCreatePlayerCard = async ({
  body,
  jwt,
  cookie,
}: {
  body: CreatePlayerCardBody;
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

    // Insert new player card
    const inserted = await db
      .insert(playerCards)
      .values({
        playerId: body.playerId,
        cardId: body.cardId,
        numOwned: body.numOwned || 1,
      })
      .returning();

    return {
      success: true,
      message: "Player card created successfully",
      data: inserted[0],
    };
  } catch (error) {
    console.error("Create player card error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * PUT /api/player-cards/:id - Update player card
 * Admin only
 */
export const apiUpdatePlayerCardSchema = {
  body: t.Object({
    numOwned: t.Optional(t.Number()),
    winCount: t.Optional(t.Number()),
    loseCount: t.Optional(t.Number()),
    highestHp: t.Optional(t.Number()),
    highestC: t.Optional(t.Number()),
    highestT: t.Optional(t.Number()),
    highestX: t.Optional(t.Number()),
  }),
  params: t.Object({
    id: t.String(),
  }),
};

type UpdatePlayerCardBody = typeof apiUpdatePlayerCardSchema.body.static;
type UpdatePlayerCardParams = typeof apiUpdatePlayerCardSchema.params.static;

export const apiUpdatePlayerCard = async ({
  body,
  params,
  jwt,
  cookie,
}: {
  body: UpdatePlayerCardBody;
  params: UpdatePlayerCardParams;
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

    const cardId = parseInt(params.id);
    if (isNaN(cardId)) {
      return { success: false, message: "Invalid card ID", data: null };
    }

    // Update player card
    const updated = await db
      .update(playerCards)
      .set({
        ...(body.numOwned !== undefined && { numOwned: body.numOwned }),
        ...(body.winCount !== undefined && { winCount: body.winCount }),
        ...(body.loseCount !== undefined && { loseCount: body.loseCount }),
        ...(body.highestHp !== undefined && { highestHp: body.highestHp }),
        ...(body.highestC !== undefined && { highestC: body.highestC }),
        ...(body.highestT !== undefined && { highestT: body.highestT }),
        ...(body.highestX !== undefined && { highestX: body.highestX }),
      })
      .where(eq(playerCards.id, cardId))
      .returning();

    if (!updated[0]) {
      return { success: false, message: "Player card not found", data: null };
    }

    return {
      success: true,
      message: "Player card updated successfully",
      data: updated[0],
    };
  } catch (error) {
    console.error("Update player card error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * DELETE /api/player-cards/:id - Delete player card
 * Admin only
 */
export const apiDeletePlayerCardSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

type DeletePlayerCardParams = typeof apiDeletePlayerCardSchema.params.static;

export const apiDeletePlayerCard = async ({
  params,
  jwt,
  cookie,
}: {
  params: DeletePlayerCardParams;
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

    const cardId = parseInt(params.id);
    if (isNaN(cardId)) {
      return { success: false, message: "Invalid card ID", data: null };
    }

    // Delete player card
    const deleted = await db
      .delete(playerCards)
      .where(eq(playerCards.id, cardId))
      .returning({ id: playerCards.id });

    if (!deleted[0]) {
      return { success: false, message: "Player card not found", data: null };
    }

    return {
      success: true,
      message: "Player card deleted successfully",
      data: deleted[0],
    };
  } catch (error) {
    console.error("Delete player card error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};
