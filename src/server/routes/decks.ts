import { Elysia, t } from "elysia";
import { db, players, playerDecks, deckCards, playerCards, masterCards } from "../../db";
import { eq, and } from "drizzle-orm";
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
} from "../../system/DeckValidation";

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
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cards: string[];
  stats: DeckStatistics;
}

async function formatDeckResponse(deck: {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cards: { cardId: string }[];
}): Promise<DeckResponse> {
  const cardIds = deck.cards.map((c) => c.cardId);
  const stats = await getDeckStatistics(cardIds);
  return {
    id: deck.id,
    name: deck.name,
    createdAt: deck.createdAt,
    updatedAt: deck.updatedAt,
    winCount: deck.winCount,
    loseCount: deck.loseCount,
    cards: cardIds,
    stats,
  };
}

/**
 * Deck API routes
 */
export const decksRoutes = new Elysia({ prefix: "/api/decks" })
  /**
   * Get all decks for a player
   */
  .get(
    "/player/:playerId",
    async ({ params, set }) => {
      const player = await db.query.players.findFirst({
        where: eq(players.id, params.playerId),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      const playerDecksData = await db.query.playerDecks.findMany({
        where: eq(playerDecks.playerId, params.playerId),
        with: {
          cards: {
            orderBy: (dc, { asc }) => asc(dc.position),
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

      return { decks };
    },
    {
      params: t.Object({
        playerId: t.String(),
      }),
    }
  )

  /**
   * Get deck by ID
   */
  .get(
    "/:id",
    async ({ params, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
        with: {
          cards: {
            orderBy: (dc, { asc }) => asc(dc.position),
          },
          player: true,
        },
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
      }

      return formatDeckResponse(deck);
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Create new deck for a player
   */
  .post(
    "/",
    async ({ body, set }) => {
      // Verify player exists
      const player = await db.query.players.findFirst({
        where: eq(players.id, body.playerId),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      // Check deck limit (3 decks max)
      const existingDecks = await db
        .select()
        .from(playerDecks)
        .where(eq(playerDecks.playerId, body.playerId));

      if (existingDecks.length >= 3) {
        set.status = 400;
        return { message: "Player already has maximum 3 decks" };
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
        id,
        playerId: body.playerId,
        name: body.name,
        createdAt: now,
        updatedAt: now,
        winCount: 0,
        loseCount: 0,
        cards: [],
        stats: emptyStats,
      };
    },
    {
      body: t.Object({
        playerId: t.String(),
        name: t.String({ minLength: 1 }),
      }),
    }
  )

  /**
   * Rename deck (PATCH for partial update)
   */
  .patch(
    "/:id",
    async ({ params, body, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
        with: {
          cards: {
            orderBy: (dc, { asc }) => asc(dc.position),
          },
        },
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
      }

      const now = new Date().toISOString();
      await db
        .update(playerDecks)
        .set({ name: body.name, updatedAt: now })
        .where(eq(playerDecks.id, params.id));

      const cardIds = deck.cards.map((c) => c.cardId);
      const stats = await getDeckStatistics(cardIds);

      return {
        id: deck.id,
        name: body.name,
        createdAt: deck.createdAt,
        updatedAt: now,
        winCount: deck.winCount,
        loseCount: deck.loseCount,
        cards: cardIds,
        stats,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        name: t.String({ minLength: 1 }),
      }),
    }
  )

  /**
   * Update deck cards with validation
   */
  .put(
    "/:id",
    async ({ params, body, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
        with: {
          player: true,
        },
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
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
          set.status = 400;
          return {
            message: `Deck must have exactly ${DECK_MAX_SIZE} cards (currently ${body.cards.length})`,
            required: DECK_MAX_SIZE,
            current: body.cards.length,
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
          set.status = 400;
          return {
            message: "Deck must have at least 1 Digimon card",
            digimonCount: 0,
          };
        }
        const ownedCards = await getPlayerOwnedCards(deck.playerId);

        // Check for armor cards
        const armorCards = body.cards.filter((cardId) => isArmorCard(cardId));
        if (armorCards.length > 0) {
          set.status = 400;
          return {
            message: "Armor cards cannot be added to decks. They are accessed through Partner Digimon.",
            invalidCards: armorCards,
          };
        }

        // Check max copies per card
        const cardCounts = new Map<string, number>();
        for (const cardId of body.cards) {
          cardCounts.set(cardId, (cardCounts.get(cardId) || 0) + 1);
        }

        for (const [cardId, count] of cardCounts) {
          if (count > MAX_COPIES_PER_CARD) {
            set.status = 400;
            return {
              message: `Maximum ${MAX_COPIES_PER_CARD} copies of the same card allowed. Card ${cardId} has ${count} copies.`,
              cardId,
              count,
              maxAllowed: MAX_COPIES_PER_CARD,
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
            set.status = 400;
            return {
              message: "Some cards are not owned or insufficient copies",
              errors: ownershipErrors,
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
            orderBy: (dc, { asc }) => asc(dc.position),
          },
        },
      });

      return formatDeckResponse(updatedDeck!);
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        name: t.Optional(t.String({ minLength: 1 })),
        cards: t.Optional(t.Array(t.String())),
      }),
    }
  )

  /**
   * Delete deck
   */
  .delete(
    "/:id",
    async ({ params, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
      }

      await db.delete(playerDecks).where(eq(playerDecks.id, params.id));
      return { message: "Deck deleted", id: params.id };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Add card to deck with validation
   */
  .post(
    "/:id/cards",
    async ({ params, body, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
        with: {
          cards: true,
          player: true,
        },
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
      }

      // Check deck size
      if (deck.cards.length >= DECK_MAX_SIZE) {
        set.status = 400;
        return { message: `Deck already has maximum ${DECK_MAX_SIZE} cards` };
      }

      // Check if armor card
      if (isArmorCard(body.cardId)) {
        set.status = 400;
        return {
          message: "Armor cards cannot be added to decks. They are accessed through Partner Digimon.",
        };
      }

      // Check max copies
      const currentCardIds = deck.cards.map((c) => c.cardId);
      const currentCount = countCardInDeck(currentCardIds, body.cardId);
      if (currentCount >= MAX_COPIES_PER_CARD) {
        set.status = 400;
        return {
          message: `Maximum ${MAX_COPIES_PER_CARD} copies of the same card allowed`,
          currentCount,
          maxAllowed: MAX_COPIES_PER_CARD,
        };
      }

      // Check ownership
      const ownedCards = await getPlayerOwnedCards(deck.playerId);
      const ownedCard = ownedCards.find((c) => c.cardId === body.cardId);
      if (!ownedCard || ownedCard.numOwned === 0) {
        set.status = 400;
        return { message: `You don't own card ${body.cardId}` };
      }

      // Check if enough copies owned
      const inDeckCount = currentCount + 1;
      if (inDeckCount > ownedCard.numOwned) {
        set.status = 400;
        return {
          message: `You only own ${ownedCard.numOwned} copies of this card`,
          owned: ownedCard.numOwned,
          inDeck: currentCount,
        };
      }

      const position = deck.cards.length;
      const now = new Date().toISOString();

      const [newCard] = await db
        .insert(deckCards)
        .values({
          deckId: params.id,
          cardId: body.cardId,
          position,
        })
        .returning();

      // Update deck timestamp
      await db
        .update(playerDecks)
        .set({ updatedAt: now })
        .where(eq(playerDecks.id, params.id));

      return {
        ...newCard,
        deckCardCount: deck.cards.length + 1,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        cardId: t.String(),
      }),
    }
  )

  /**
   * Remove card from deck by position
   */
  .delete(
    "/:id/cards/:position",
    async ({ params, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
        with: { cards: true },
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
      }

      const position = parseInt(params.position, 10);
      const cardToRemove = deck.cards.find((c) => c.position === position);

      if (!cardToRemove) {
        set.status = 404;
        return { message: "Card not found at position" };
      }

      // Delete the card
      await db
        .delete(deckCards)
        .where(
          and(
            eq(deckCards.deckId, params.id),
            eq(deckCards.position, position)
          )
        );

      // Reorder remaining cards
      for (const card of deck.cards) {
        if (card.position > position) {
          await db
            .update(deckCards)
            .set({ position: card.position - 1 })
            .where(eq(deckCards.id, card.id));
        }
      }

      // Update deck timestamp
      const now = new Date().toISOString();
      await db
        .update(playerDecks)
        .set({ updatedAt: now })
        .where(eq(playerDecks.id, params.id));

      return { message: "Card removed", position };
    },
    {
      params: t.Object({
        id: t.String(),
        position: t.String(),
      }),
    }
  )

  /**
   * Validate card addition (check without adding)
   */
  .post(
    "/:id/validate",
    async ({ params, body, set }) => {
      const deck = await db.query.playerDecks.findFirst({
        where: eq(playerDecks.id, params.id),
        with: {
          cards: true,
          player: true,
        },
      });

      if (!deck) {
        set.status = 404;
        return { message: "Deck not found" };
      }

      const allCards = await getMasterCardsMap();
      const ownedCards = await getPlayerOwnedCards(deck.playerId);
      const currentCardIds = deck.cards.map((c) => c.cardId);

      const errors: string[] = [];
      let canAdd = true;

      // Check if armor card
      if (isArmorCard(body.cardId)) {
        canAdd = false;
        errors.push("Armor cards cannot be added to decks");
      }

      // Check deck size
      if (deck.cards.length >= DECK_MAX_SIZE) {
        canAdd = false;
        errors.push(`Deck is full (${DECK_MAX_SIZE} cards)`);
      }

      // Check max copies
      const currentCount = countCardInDeck(currentCardIds, body.cardId);
      if (currentCount >= MAX_COPIES_PER_CARD) {
        canAdd = false;
        errors.push(`Already have ${MAX_COPIES_PER_CARD} copies`);
      }

      // Check ownership
      const ownedCard = ownedCards.find((c) => c.cardId === body.cardId);
      if (!ownedCard || ownedCard.numOwned === 0) {
        canAdd = false;
        errors.push("You don't own this card");
      } else if (currentCount + 1 > ownedCard.numOwned) {
        canAdd = false;
        errors.push(`Only own ${ownedCard.numOwned} copies`);
      }

      return {
        cardId: body.cardId,
        canAdd,
        errors,
        currentInDeck: currentCount,
        owned: ownedCard?.numOwned || 0,
        maxAllowed: MAX_COPIES_PER_CARD,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        cardId: t.String(),
      }),
    }
  );
