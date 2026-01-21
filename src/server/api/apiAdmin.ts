import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { t, type Static } from "elysia";
import { PlayerCardStore } from "@dbstore/PlayerCardStore";
import { MasterCardStore } from "@dbstore/MasterCardStore";
import { db } from "@db/index";
import { playerCards, playerDecks, deckCards, players } from "@db/schema";
import { eq } from "drizzle-orm";
import { tryError } from "@utils/tryError";

/**
 * Schema for admin gift card endpoint
 */
export const apiAdminGiftCardSchema = {
  body: t.Object({
    playerId: t.String(),
    cardId: t.String(),
    quantity: t.Number({ minimum: 1, maximum: 99 }),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
    }),
  },
};

type AdminGiftCardBody = Static<typeof apiAdminGiftCardSchema.body>;

/**
 * Admin: Give cards to a player
 * Adds or increments card quantity in player's collection
 */
export const apiAdminGiftCard = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: AdminGiftCardBody }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const { playerId, cardId, quantity } = body;

    // Add card using PlayerCardStore (includes max 6 unique cards validation)
    const addResult = await PlayerCardStore.addCard(playerId, cardId, quantity);

    return {
      success: addResult.success,
      message: addResult.message,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Admin gift card error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to give card to player",
    };
  }

  return result;
};

/**
 * Schema for admin gift all cards endpoint
 */
export const apiAdminGiftAllCardsSchema = {
  body: t.Object({
    playerId: t.String(),
    quantity: t.Optional(t.Number({ minimum: 1, maximum: 6 })),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
      data: t.Optional(
        t.Object({
          totalCards: t.Number(),
          successCount: t.Number(),
          failureCount: t.Number(),
        }),
      ),
    }),
  },
};

type AdminGiftAllCardsBody = Static<typeof apiAdminGiftAllCardsSchema.body>;

/**
 * Admin: Give all cards to a player
 * Adds all master cards to player's collection with specified quantity
 */
export const apiAdminGiftAllCards = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: AdminGiftAllCardsBody }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const { playerId, quantity = 6 } = body;

    // Get all master cards
    const allCards = await MasterCardStore.search({ limit: 10000 });

    let successCount = 0;
    let failureCount = 0;

    // Add each card to player's collection
    for (const card of allCards.data) {
      const [addResult, addErr] = await tryError(() =>
        PlayerCardStore.addCard(playerId, card.number, quantity),
      );

      if (addErr) {
        console.error(`Failed to add card ${card.number}:`, addErr);
        failureCount++;
      } else if (addResult.success) {
        successCount++;
      } else {
        failureCount++;
      }
    }

    return {
      success: true,
      message: `Gifted all cards to player (${successCount} succeeded, ${failureCount} failed)`,
      data: {
        totalCards: allCards.data.length,
        successCount,
        failureCount,
      },
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Admin gift all cards error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to gift all cards",
      data: undefined,
    };
  }

  return result;
};

/**
 * Schema for admin reset player endpoint
 */
export const apiAdminResetPlayerSchema = {
  body: t.Object({
    playerId: t.String(),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
    }),
  },
};

type AdminResetPlayerBody = Static<typeof apiAdminResetPlayerSchema.body>;

/**
 * Admin: Reset player data
 * Removes all cards, decks, and resets stats for a player
 */
export const apiAdminResetPlayer = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: AdminResetPlayerBody }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const { playerId } = body;

    // Delete all player cards
    await db.delete(playerCards).where(eq(playerCards.playerId, playerId));

    // Get all player decks
    const decks = await db
      .select()
      .from(playerDecks)
      .where(eq(playerDecks.playerId, playerId));

    // Delete deck cards for each deck
    for (const deck of decks) {
      await db.delete(deckCards).where(eq(deckCards.deckId, deck.id));
    }

    // Delete all player decks
    await db.delete(playerDecks).where(eq(playerDecks.playerId, playerId));

    // Reset player stats
    await db
      .update(players)
      .set({
        winCount: 0,
        loseCount: 0,
        activeDeckId: null,
        updatedAt: new Date(),
      })
      .where(eq(players.id, playerId));

    return {
      success: true,
      message: "Player data has been reset successfully",
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Admin reset player error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to reset player data",
    };
  }

  return result;
};

/**
 * Schema for admin ban player endpoint
 */
export const apiAdminBanPlayerSchema = {
  body: t.Object({
    playerId: t.String(),
    reason: t.String({ minLength: 1 }),
    bannedUntil: t.Optional(t.Number()), // Unix timestamp, null for permanent
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
    }),
  },
};

type AdminBanPlayerBody = Static<typeof apiAdminBanPlayerSchema.body>;

/**
 * Admin: Ban a player
 * Sets ban status with reason and optional expiration
 */
export const apiAdminBanPlayer = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: AdminBanPlayerBody }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const { playerId, reason, bannedUntil } = body;

    // Update player ban status
    await db
      .update(players)
      .set({
        isBanned: true,
        bannedDate: new Date(),
        bannedReason: reason,
        bannedUntil: bannedUntil ? new Date(bannedUntil * 1000) : null,
        updatedAt: new Date(),
      })
      .where(eq(players.id, playerId));

    const banType = bannedUntil ? "temporarily banned" : "permanently banned";
    return {
      success: true,
      message: `Player has been ${banType} successfully`,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Admin ban player error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to ban player",
    };
  }

  return result;
};

/**
 * Schema for admin unban player endpoint
 */
export const apiAdminUnbanPlayerSchema = {
  body: t.Object({
    playerId: t.String(),
  }),
  response: {
    200: t.Object({
      success: t.Boolean(),
      message: t.String(),
    }),
  },
};

type AdminUnbanPlayerBody = Static<typeof apiAdminUnbanPlayerSchema.body>;

/**
 * Admin: Unban a player
 * Removes ban status and clears ban data
 */
export const apiAdminUnbanPlayer = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: AdminUnbanPlayerBody }) => {
  const [result, error] = await tryError(async () => {
    // Check authentication
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const { playerId } = body;

    // Clear player ban status
    await db
      .update(players)
      .set({
        isBanned: false,
        bannedDate: null,
        bannedReason: null,
        bannedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(players.id, playerId));

    return {
      success: true,
      message: "Player has been unbanned successfully",
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error("Admin unban player error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to unban player",
    };
  }

  return result;
};
