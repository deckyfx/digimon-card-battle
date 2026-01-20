import type { ElysiaDefaultCookie } from "@src/server/types";
import { t, type Cookie } from "elysia";
import { db, players, playerDecks, deckCards, playerCards, masterCards } from "@src/db";
import { eq, and } from "drizzle-orm";
import type { JWT } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";
import {
  DECK_MIN_SIZE,
  DECK_MAX_SIZE,
  MAX_COPIES_PER_CARD,
  validateDeck,
  computeDeckStatistics,
  isArmorCard,
  countCardInDeck,
  type DeckCardInfo,
  type OwnedCardInfo,
  type DeckStatistics,
} from "@src/system/DeckValidation";

/**
 * Helper to get all master cards as a Map for validation
 */
async function getMasterCardsMap(): Promise<Map<string, DeckCardInfo>> {
  const cards = await db.select().from(masterCards);
  const map = new Map<string, DeckCardInfo>();
  for (const card of cards) {
    map.set(card.number, {
      number: card.number,
      type: card.type as "digimon" | "option",
      specialty: card.specialty,
      level: card.level,
    });
  }
  return map;
}

/**
 * Helper to get player's owned cards
 */
async function getPlayerOwnedCards(playerId: string): Promise<OwnedCardInfo[]> {
  const cards = await db
    .select()
    .from(playerCards)
    .where(eq(playerCards.playerId, playerId));
  return cards.map((c) => ({
    cardId: c.cardId,
    numOwned: c.numOwned,
  }));
}

/**
 * Helper to compute deck statistics
 */
async function getDeckStatistics(deckCardIds: string[]): Promise<DeckStatistics> {
  const allCards = await getMasterCardsMap();
  return computeDeckStatistics(deckCardIds, allCards);
}

/**
 * Format deck response with statistics
 */
interface DeckResponse {
  id: string;
  playerId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cards: string[];
  stats: DeckStatistics;
}

/**
 * GET /api/decks/player/:playerId - Get all decks for a player
 */
export const apiGetPlayerDecksSchema = {
  params: t.Object({
    playerId: t.String(),
  }),
};

type GetPlayerDecksParams = typeof apiGetPlayerDecksSchema.params.static;

export const apiGetPlayerDecks = async ({
  params,
  jwt,
  cookie,
}: {
  params: GetPlayerDecksParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Verify player exists
    const player = await db.query.players.findFirst({
      where: eq(players.id, params.playerId),
    });

    if (!player) {
      return { success: false, message: "Player not found", data: null };
    }

    // Get player's decks with cards
    const playerDecksData = await db.query.playerDecks.findMany({
      where: eq(playerDecks.playerId, params.playerId),
      with: {
        cards: {
          orderBy: (dc, { asc }) => [asc(dc.position)],
        },
      },
    });

    const allCards = await getMasterCardsMap();
    const decks = await Promise.all(
      playerDecksData.map(async (deck) => {
        const cardIds = deck.cards.map((c) => c.cardId);
        const stats = computeDeckStatistics(cardIds, allCards);
        return {
          id: deck.id,
          playerId: deck.playerId,
          name: deck.name,
          createdAt: deck.createdAt,
          updatedAt: deck.updatedAt,
          winCount: deck.winCount,
          loseCount: deck.loseCount,
          cards: cardIds,
          stats,
        };
      })
    );

    return { success: true, message: "Decks retrieved successfully", data: decks };
  } catch (error) {
    console.error("Get player decks error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * POST /api/decks - Create new deck for a player
 */
export const apiCreateDeckSchema = {
  body: t.Object({
    playerId: t.String(),
    name: t.String({ minLength: 1 }),
  }),
};

type CreateDeckBody = typeof apiCreateDeckSchema.body.static;

export const apiCreateDeck = async ({
  body,
  jwt,
  cookie,
}: {
  body: CreateDeckBody;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Verify player exists
    const player = await db.query.players.findFirst({
      where: eq(players.id, body.playerId),
    });

    if (!player) {
      return { success: false, message: "Player not found", data: null };
    }

    // Check deck limit (3 decks max)
    const existingDecks = await db
      .select()
      .from(playerDecks)
      .where(eq(playerDecks.playerId, body.playerId));

    if (existingDecks.length >= 3) {
      return {
        success: false,
        message: "Player already has maximum 3 decks",
        data: null,
      };
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db.insert(playerDecks).values({
      id,
      playerId: body.playerId,
      name: body.name,
      createdAt: now,
      updatedAt: now,
      winCount: 0,
      loseCount: 0,
    });

    const emptyStats = computeDeckStatistics([], new Map());

    return {
      success: true,
      message: "Deck created successfully",
      data: {
        id,
        playerId: body.playerId,
        name: body.name,
        createdAt: now,
        updatedAt: now,
        winCount: 0,
        loseCount: 0,
        cards: [],
        stats: emptyStats,
      },
    };
  } catch (error) {
    console.error("Create deck error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * PUT /api/decks/:id - Update deck (name and/or cards)
 */
export const apiUpdateDeckSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    name: t.Optional(t.String({ minLength: 1 })),
    cards: t.Optional(t.Array(t.String())),
  }),
};

type UpdateDeckParams = typeof apiUpdateDeckSchema.params.static;
type UpdateDeckBody = typeof apiUpdateDeckSchema.body.static;

export const apiUpdateDeck = async ({
  params,
  body,
  jwt,
  cookie,
}: {
  params: UpdateDeckParams;
  body: UpdateDeckBody;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    const deck = await db.query.playerDecks.findFirst({
      where: eq(playerDecks.id, params.id),
      with: {
        player: true,
      },
    });

    if (!deck) {
      return { success: false, message: "Deck not found", data: null };
    }

    const now = new Date().toISOString();

    // Update name if provided
    if (body.name) {
      await db
        .update(playerDecks)
        .set({ name: body.name, updatedAt: now })
        .where(eq(playerDecks.id, params.id));
    }

    // Update cards if provided
    if (body.cards !== undefined) {
      // Deck must have exactly 30 cards
      if (body.cards.length !== DECK_MAX_SIZE) {
        return {
          success: false,
          message: `Deck must have exactly ${DECK_MAX_SIZE} cards (currently ${body.cards.length})`,
          data: null,
        };
      }

      // Validate cards
      const allCards = await getMasterCardsMap();

      // Deck must have at least 1 digimon card
      const digimonCount = body.cards.reduce((count, cardId) => {
        const card = allCards.get(cardId);
        return card?.type === "digimon" ? count + 1 : count;
      }, 0);

      if (digimonCount === 0) {
        return {
          success: false,
          message: "Deck must have at least 1 Digimon card",
          data: null,
        };
      }

      const ownedCards = await getPlayerOwnedCards(deck.playerId);

      // Check for armor cards
      const armorCards = body.cards.filter((cardId) => isArmorCard(cardId));
      if (armorCards.length > 0) {
        return {
          success: false,
          message:
            "Armor cards cannot be added to decks. They are accessed through Partner Digimon.",
          data: null,
        };
      }

      // Check max copies per card
      const cardCounts = new Map<string, number>();
      for (const cardId of body.cards) {
        cardCounts.set(cardId, (cardCounts.get(cardId) || 0) + 1);
      }

      for (const [cardId, count] of cardCounts) {
        if (count > MAX_COPIES_PER_CARD) {
          return {
            success: false,
            message: `Maximum ${MAX_COPIES_PER_CARD} copies of the same card allowed. Card ${cardId} has ${count} copies.`,
            data: null,
          };
        }
      }

      // Check ownership
      const validationResult = validateDeck(body.cards, ownedCards, allCards);
      if (!validationResult.valid) {
        const ownershipErrors = validationResult.errors.filter(
          (e) => e.type === "NOT_OWNED" || e.type === "INSUFFICIENT_OWNED"
        );
        if (ownershipErrors.length > 0) {
          return {
            success: false,
            message: "Some cards are not owned or insufficient copies",
            data: ownershipErrors,
          };
        }
      }

      // Clear existing cards
      await db.delete(deckCards).where(eq(deckCards.deckId, params.id));

      // Add new cards
      if (body.cards.length > 0) {
        await db.insert(deckCards).values(
          body.cards.map((cardId, index) => ({
            deckId: params.id,
            cardId,
            position: index,
          }))
        );
      }

      await db
        .update(playerDecks)
        .set({ updatedAt: now })
        .where(eq(playerDecks.id, params.id));
    }

    // Return updated deck
    const updatedDeck = await db.query.playerDecks.findFirst({
      where: eq(playerDecks.id, params.id),
      with: {
        cards: {
          orderBy: (dc, { asc }) => [asc(dc.position)],
        },
      },
    });

    if (!updatedDeck) {
      return { success: false, message: "Deck not found after update", data: null };
    }

    const cardIds = updatedDeck.cards.map((c) => c.cardId);
    const stats = await getDeckStatistics(cardIds);

    return {
      success: true,
      message: "Deck updated successfully",
      data: {
        id: updatedDeck.id,
        playerId: updatedDeck.playerId,
        name: updatedDeck.name,
        createdAt: updatedDeck.createdAt,
        updatedAt: updatedDeck.updatedAt,
        winCount: updatedDeck.winCount,
        loseCount: updatedDeck.loseCount,
        cards: cardIds,
        stats,
      },
    };
  } catch (error) {
    console.error("Update deck error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * DELETE /api/decks/:id - Delete deck
 */
export const apiDeleteDeckSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

type DeleteDeckParams = typeof apiDeleteDeckSchema.params.static;

export const apiDeleteDeck = async ({
  params,
  jwt,
  cookie,
}: {
  params: DeleteDeckParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    const deck = await db.query.playerDecks.findFirst({
      where: eq(playerDecks.id, params.id),
    });

    if (!deck) {
      return { success: false, message: "Deck not found", data: null };
    }

    await db.delete(playerDecks).where(eq(playerDecks.id, params.id));
    return {
      success: true,
      message: "Deck deleted successfully",
      data: { id: params.id },
    };
  } catch (error) {
    console.error("Delete deck error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};
