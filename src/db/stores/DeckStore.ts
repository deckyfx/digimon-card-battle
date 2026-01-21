import { db } from "@db/index";
import {
  playerDecks,
  deckCards,
  players,
  playerCards,
  masterCards,
} from "@db/schema";
import { eq, and, count, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { PlayerDeck, MasterCard } from "@db/schema";

/**
 * Deck validation constants
 */
export const DECK_SIZE = 30;
export const MAX_DECKS_PER_PLAYER = 3;
export const MAX_COPIES_PER_CARD = 4;
export const MIN_DIGIMON_CARDS = 1;

/**
 * Deck statistics interface
 */
export interface DeckStatistics {
  totalCards: number;
  digimonCount: number;
  optionCount: number;
  // Specialty (color) counts
  fireCount: number;
  iceCount: number;
  natureCount: number;
  darknessCount: number;
  rareCount: number;
  // Level (rarity) counts
  rCount: number;
  cCount: number;
  uCount: number;
  // Validity
  isValid: boolean;
  isComplete: boolean;
}

/**
 * Deck with cards and statistics
 */
export interface DeckWithDetails extends PlayerDeck {
  cards: string[];
  stats: DeckStatistics;
}

/**
 * DeckStore
 * Handles all deck management operations with business logic
 */
export class DeckStore {
  /**
   * Get all decks for a player with cards and statistics
   *
   * @param playerId - Player ID
   * @returns Array of decks with details
   */
  static async getPlayerDecks(playerId: string): Promise<DeckWithDetails[]> {
    // Get decks for player
    const decks = await db
      .select()
      .from(playerDecks)
      .where(eq(playerDecks.playerId, playerId));

    // Get cards for each deck
    const decksWithDetails: DeckWithDetails[] = [];

    for (const deck of decks) {
      const cards = await this.getDeckCards(deck.id);
      const stats = await this.calculateDeckStats(cards);

      decksWithDetails.push({
        ...deck,
        cards,
        stats,
      });
    }

    return decksWithDetails;
  }

  /**
   * Get deck cards (ordered by position)
   *
   * @param deckId - Deck ID
   * @returns Array of card IDs
   */
  static async getDeckCards(deckId: string): Promise<string[]> {
    const cards = await db
      .select()
      .from(deckCards)
      .where(eq(deckCards.deckId, deckId))
      .orderBy(deckCards.position);

    return cards.map((c) => c.cardId);
  }

  /**
   * Calculate deck statistics
   *
   * @param cardIds - Array of card IDs in deck
   * @returns Deck statistics
   */
  static async calculateDeckStats(cardIds: string[]): Promise<DeckStatistics> {
    const stats: DeckStatistics = {
      totalCards: cardIds.length,
      digimonCount: 0,
      optionCount: 0,
      fireCount: 0,
      iceCount: 0,
      natureCount: 0,
      darknessCount: 0,
      rareCount: 0,
      rCount: 0,
      cCount: 0,
      uCount: 0,
      isValid: false,
      isComplete: false,
    };

    if (cardIds.length === 0) {
      return stats;
    }

    // Get all unique card IDs
    const uniqueCardIds = [...new Set(cardIds)];

    // Get card details
    const cards = await db
      .select()
      .from(masterCards)
      .where(inArray(masterCards.number, uniqueCardIds));

    // Count cards by type, specialty, and level
    for (const cardId of cardIds) {
      const card = cards.find((c) => c.number === cardId);
      if (!card) continue;

      // Type counts
      if (card.type === "digimon") {
        stats.digimonCount++;
      } else if (card.type === "option") {
        stats.optionCount++;
      }

      // Specialty counts (for digimon)
      if (card.type === "digimon") {
        const specialty = card.specialty.toLowerCase();
        if (specialty === "fire") stats.fireCount++;
        else if (specialty === "ice") stats.iceCount++;
        else if (specialty === "nature") stats.natureCount++;
        else if (specialty === "darkness" || specialty === "dark")
          stats.darknessCount++;
        else if (specialty === "rare") stats.rareCount++;
      }

      // Level counts (for digimon)
      if (card.type === "digimon") {
        const level = card.level.toUpperCase();
        if (level === "R") stats.rCount++;
        else if (level === "C") stats.cCount++;
        else if (level === "U") stats.uCount++;
      }
    }

    // Validation
    stats.isComplete = stats.totalCards === DECK_SIZE;
    stats.isValid = stats.isComplete && stats.digimonCount >= MIN_DIGIMON_CARDS;

    return stats;
  }

  /**
   * Create new deck for player
   *
   * @param playerId - Player ID
   * @param name - Deck name
   * @returns Created deck with details
   * @throws Error if max decks exceeded
   */
  static async createDeck(
    playerId: string,
    name: string,
  ): Promise<DeckWithDetails> {
    // Check deck count
    const deckCount = await db
      .select({ count: count() })
      .from(playerDecks)
      .where(eq(playerDecks.playerId, playerId));

    if ((deckCount[0]?.count || 0) >= MAX_DECKS_PER_PLAYER) {
      throw new Error(`Cannot create more than ${MAX_DECKS_PER_PLAYER} decks`);
    }

    // Create deck
    const newDeck = await db
      .insert(playerDecks)
      .values({
        id: nanoid(),
        playerId,
        name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning();

    const deck = newDeck[0];
    if (!deck) {
      throw new Error("Failed to create deck");
    }

    return {
      ...deck,
      cards: [],
      stats: await this.calculateDeckStats([]),
    };
  }

  /**
   * Update deck cards
   * Validates deck composition before saving
   *
   * @param deckId - Deck ID
   * @param cardIds - Array of card IDs (must be exactly 30)
   * @param playerId - Player ID for ownership verification
   * @returns Updated deck with details
   * @throws Error if validation fails
   */
  static async updateDeckCards(
    deckId: string,
    cardIds: string[],
    playerId: string,
  ): Promise<DeckWithDetails> {
    // Validate deck size
    if (cardIds.length !== DECK_SIZE) {
      throw new Error(`Deck must contain exactly ${DECK_SIZE} cards`);
    }

    // Validate card ownership and copy limits
    const validation = await this.validateDeckCards(cardIds, playerId);
    if (!validation.valid) {
      throw new Error(validation.error || "Invalid deck composition");
    }

    // Delete existing cards
    await db.delete(deckCards).where(eq(deckCards.deckId, deckId));

    // Insert new cards
    await db.insert(deckCards).values(
      cardIds.map((cardId, index) => ({
        deckId,
        cardId,
        position: index,
      })),
    );

    // Update deck timestamp
    await db
      .update(playerDecks)
      .set({ updatedAt: new Date().toISOString() })
      .where(eq(playerDecks.id, deckId));

    // Get updated deck
    const deck = await db
      .select()
      .from(playerDecks)
      .where(eq(playerDecks.id, deckId))
      .limit(1);

    if (!deck[0]) {
      throw new Error("Deck not found");
    }

    const stats = await this.calculateDeckStats(cardIds);

    return {
      ...deck[0],
      cards: cardIds,
      stats,
    };
  }

  /**
   * Validate deck card composition
   *
   * @param cardIds - Array of card IDs
   * @param playerId - Player ID
   * @returns Validation result
   */
  static async validateDeckCards(
    cardIds: string[],
    playerId: string,
  ): Promise<{ valid: boolean; error?: string }> {
    // Check for max copies per card
    const cardCounts = new Map<string, number>();
    for (const cardId of cardIds) {
      cardCounts.set(cardId, (cardCounts.get(cardId) || 0) + 1);
    }

    for (const [cardId, count] of cardCounts.entries()) {
      if (count > MAX_COPIES_PER_CARD) {
        return {
          valid: false,
          error: `Card ${cardId} exceeds maximum of ${MAX_COPIES_PER_CARD} copies`,
        };
      }
    }

    // Check ownership
    const uniqueCardIds = [...cardCounts.keys()];
    const ownedCards = await db
      .select()
      .from(playerCards)
      .where(
        and(
          eq(playerCards.playerId, playerId),
          inArray(playerCards.cardId, uniqueCardIds),
        ),
      );

    for (const [cardId, neededCount] of cardCounts.entries()) {
      const owned = ownedCards.find((c) => c.cardId === cardId);
      if (!owned || owned.numOwned < neededCount) {
        return {
          valid: false,
          error: `Not enough copies of card ${cardId} (need ${neededCount}, own ${owned?.numOwned || 0})`,
        };
      }
    }

    // Check for at least 1 Digimon card
    const uniqueCards = await db
      .select()
      .from(masterCards)
      .where(inArray(masterCards.number, uniqueCardIds));

    const digimonCount = cardIds.filter((cardId) => {
      const card = uniqueCards.find((c) => c.number === cardId);
      return card?.type === "digimon";
    }).length;

    if (digimonCount < MIN_DIGIMON_CARDS) {
      return {
        valid: false,
        error: `Deck must contain at least ${MIN_DIGIMON_CARDS} Digimon card`,
      };
    }

    return { valid: true };
  }

  /**
   * Rename deck
   *
   * @param deckId - Deck ID
   * @param name - New deck name
   * @returns Updated deck
   */
  static async renameDeck(
    deckId: string,
    name: string,
  ): Promise<PlayerDeck | null> {
    const result = await db
      .update(playerDecks)
      .set({
        name,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(playerDecks.id, deckId))
      .returning();

    return result[0] || null;
  }

  /**
   * Delete deck
   *
   * @param deckId - Deck ID
   * @param playerId - Player ID for ownership verification
   * @returns Success status
   * @throws Error if deck is active
   */
  static async deleteDeck(deckId: string, playerId: string): Promise<boolean> {
    // Check if deck is active
    const player = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (player[0]?.activeDeckId === deckId) {
      throw new Error(
        "Cannot delete active deck. Set another deck as active first.",
      );
    }

    // Delete deck (cascade will delete deck_cards)
    const result = await db
      .delete(playerDecks)
      .where(eq(playerDecks.id, deckId))
      .returning();

    return result.length > 0;
  }

  /**
   * Set active deck for player
   *
   * @param playerId - Player ID
   * @param deckId - Deck ID (null to clear active deck)
   * @returns Success status
   * @throws Error if deck is not complete/valid
   */
  static async setActiveDeck(
    playerId: string,
    deckId: string | null,
  ): Promise<boolean> {
    // If setting a deck, validate it's complete
    if (deckId) {
      const deck = await db
        .select()
        .from(playerDecks)
        .where(
          and(eq(playerDecks.id, deckId), eq(playerDecks.playerId, playerId)),
        )
        .limit(1);

      if (!deck[0]) {
        throw new Error("Deck not found");
      }

      const cards = await this.getDeckCards(deckId);
      const stats = await this.calculateDeckStats(cards);

      if (!stats.isValid) {
        throw new Error(
          "Deck must be complete (30 cards with at least 1 Digimon)",
        );
      }
    }

    // Update player's active deck
    const result = await db
      .update(players)
      .set({ activeDeckId: deckId })
      .where(eq(players.id, playerId))
      .returning();

    return result.length > 0;
  }
}
