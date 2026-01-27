import { db } from "@db/index";
import { playerCards, masterCards, playerDecks, deckCards } from "@db/schema";
import { eq, and, count, like, or, asc, desc, sql } from "drizzle-orm";
import type { PlayerCard, MasterCard } from "@db/schema";
import {
  SortDirection,
  type SortDirection as SortDirectionType,
  CardSortBy,
  type CardSortBy as CardSortByType,
  CardType,
  type CardType as CardTypeType,
  CardSpecialty,
  type CardSpecialty as CardSpecialtyType,
} from "@src/types";

/**
 * Extended player card with deck usage information
 */
export interface PlayerCardWithDetails extends PlayerCard {
  card: MasterCard;
  inDeckCount: number;
}

/**
 * Paginated player cards response
 */
export interface PaginatedPlayerCards {
  data: PlayerCardWithDetails[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * PlayerCardStore
 * Handles all player card collection operations with business logic
 */
export class PlayerCardStore {
  /**
   * Maximum copies of the same card a player can own
   */
  private static readonly MAX_COPIES_PER_CARD = 6;

  /**
   * Add cards to player's collection
   * Enforces max 6 copies per card rule
   *
   * @param playerId - Player ID
   * @param cardId - Card ID to add
   * @param quantity - Quantity to add (default: 1)
   * @returns Success status with message
   * @throws Error if max copies per card exceeded
   */
  static async addCard(
    playerId: string,
    cardId: string,
    quantity: number = 1,
  ): Promise<{ success: boolean; message: string }> {
    // Validate quantity
    if (quantity < 1 || quantity > 99) {
      return {
        success: false,
        message: "Quantity must be between 1 and 99",
      };
    }

    // Validate card exists in master cards
    const masterCard = await db
      .select()
      .from(masterCards)
      .where(eq(masterCards.number, cardId))
      .limit(1);

    if (masterCard.length === 0) {
      return {
        success: false,
        message: `Card ${cardId} does not exist in master cards database`,
      };
    }

    // Check if player already owns this card
    const existingCard = await db
      .select()
      .from(playerCards)
      .where(
        and(eq(playerCards.playerId, playerId), eq(playerCards.cardId, cardId)),
      )
      .limit(1);

    if (existingCard.length > 0 && existingCard[0]) {
      // Update existing card quantity
      const card = existingCard[0];
      const newQuantity = card.numOwned + quantity;

      // Check if new quantity exceeds max copies per card
      if (newQuantity > this.MAX_COPIES_PER_CARD) {
        return {
          success: false,
          message: `Cannot add ${quantity}x. Player can only own maximum ${this.MAX_COPIES_PER_CARD} copies of this card (currently owns ${card.numOwned})`,
        };
      }

      await db
        .update(playerCards)
        .set({ numOwned: newQuantity })
        .where(eq(playerCards.id, card.id));

      return {
        success: true,
        message: `Added ${quantity}x to existing card (total: ${newQuantity})`,
      };
    } else {
      // Check if quantity exceeds max copies per card for new card
      if (quantity > this.MAX_COPIES_PER_CARD) {
        return {
          success: false,
          message: `Cannot add ${quantity}x. Player can only own maximum ${this.MAX_COPIES_PER_CARD} copies of any card`,
        };
      }

      // Insert new card
      await db.insert(playerCards).values({
        playerId,
        cardId,
        numOwned: quantity,
      });

      return {
        success: true,
        message: `Added ${quantity}x new card to collection`,
      };
    }
  }

  /**
   * Remove cards from player's collection
   * Prevents removing cards that are currently in decks
   *
   * @param playerId - Player ID
   * @param cardId - Card ID to remove
   * @param quantity - Quantity to remove (default: 1)
   * @returns Success status with message
   */
  static async removeCard(
    playerId: string,
    cardId: string,
    quantity: number = 1,
  ): Promise<{ success: boolean; message: string }> {
    const existingCard = await db
      .select()
      .from(playerCards)
      .where(
        and(eq(playerCards.playerId, playerId), eq(playerCards.cardId, cardId)),
      )
      .limit(1);

    if (!existingCard.length || !existingCard[0]) {
      return {
        success: false,
        message: "Player does not own this card",
      };
    }

    const card = existingCard[0];

    // Check how many of this card are in decks
    const inDeckCount = await this.getCardInDeckCount(playerId, cardId);
    const newQuantity = card.numOwned - quantity;

    // Prevent removal if it would go below the number in decks
    if (newQuantity < inDeckCount) {
      return {
        success: false,
        message: `Cannot remove card. ${inDeckCount}x currently in decks (need at least ${inDeckCount}, have ${card.numOwned})`,
      };
    }

    if (newQuantity <= 0) {
      // Remove card entirely
      await db.delete(playerCards).where(eq(playerCards.id, card.id));

      return {
        success: true,
        message: "Card removed from collection",
      };
    } else {
      // Update quantity
      await db
        .update(playerCards)
        .set({ numOwned: newQuantity })
        .where(eq(playerCards.id, card.id));

      return {
        success: true,
        message: `Removed ${quantity}x (remaining: ${newQuantity})`,
      };
    }
  }

  /**
   * Get all cards owned by player with full card details and deck usage
   *
   * @param playerId - Player ID
   * @returns Array of player cards with master card details and deck counts
   */
  static async getPlayerCards(
    playerId: string,
  ): Promise<PlayerCardWithDetails[]> {
    const cards = await db
      .select()
      .from(playerCards)
      .innerJoin(masterCards, eq(playerCards.cardId, masterCards.number))
      .where(eq(playerCards.playerId, playerId));

    // Get deck counts for all cards
    const cardsWithDeckCount = await Promise.all(
      cards.map(async (row) => {
        const inDeckCount = await this.getCardInDeckCount(
          playerId,
          row.player_cards.cardId,
        );

        return {
          ...row.player_cards,
          card: row.master_cards,
          inDeckCount,
        };
      }),
    );

    return cardsWithDeckCount;
  }

  /**
   * Get player cards with pagination, search, filter, and ordering
   *
   * @param playerId - Player ID
   * @param options - Query options
   * @returns Paginated player cards
   */
  static async getPlayerCardsPaginated(
    playerId: string,
    options: {
      page?: number;
      limit?: number;
      search?: string;
      specialty?: string;
      type?: string;
      optionType?: string;
      sortBy?: CardSortByType;
      sortOrder?: SortDirectionType;
    } = {},
  ): Promise<PaginatedPlayerCards> {
    const {
      page = 1,
      limit = 12,
      search = "",
      specialty = "",
      type = "",
      optionType = "",
      sortBy = CardSortBy.Number,
      sortOrder = SortDirection.Asc,
    } = options;

    // Build all conditions first
    const conditions = [eq(playerCards.playerId, playerId)];

    if (search) {
      conditions.push(like(masterCards.name, `%${search}%`));
    }

    if (specialty) {
      conditions.push(eq(masterCards.specialty, specialty as CardSpecialtyType));
    }

    if (type) {
      conditions.push(eq(masterCards.type, type as CardTypeType));
    }

    // Option type filter
    if (optionType && optionType !== "all") {
      if (optionType === "digivolve") {
        conditions.push(eq(masterCards.type, CardType.Option));
        conditions.push(like(masterCards.name, "%digivolve%"));
      } else if (optionType === "regular") {
        conditions.push(eq(masterCards.type, CardType.Option));
        conditions.push(sql`${masterCards.name} NOT LIKE '%digivolve%'`);
      }
    }

    // Determine sort column with explicit mapping
    let orderColumn;
    switch (sortBy) {
      case CardSortBy.Number:
        orderColumn = masterCards.number;
        break;
      case CardSortBy.Type:
        orderColumn = masterCards.type;
        break;
      case CardSortBy.Specialty:
        orderColumn = masterCards.specialty;
        break;
      case CardSortBy.Level:
        orderColumn = masterCards.level;
        break;
      case CardSortBy.Name:
        orderColumn = masterCards.name;
        break;
      case CardSortBy.Hp:
        orderColumn = masterCards.hp;
        break;
      case CardSortBy.Dpr:
        orderColumn = masterCards.dpr;
        break;
      default:
        throw new Error(`Invalid sort field: ${sortBy satisfies never}`);
    }

    // Build query with all conditions and sorting
    const allCards = await db
      .select()
      .from(playerCards)
      .innerJoin(masterCards, eq(playerCards.cardId, masterCards.number))
      .where(and(...conditions))
      .orderBy(sortOrder === SortDirection.Asc ? asc(orderColumn) : desc(orderColumn));
    const total = allCards.length;

    // Apply pagination
    const offset = (page - 1) * limit;
    const paginatedCards = allCards.slice(offset, offset + limit);

    // Get deck counts for paginated cards
    const cardsWithDeckCount = await Promise.all(
      paginatedCards.map(async (row) => {
        const inDeckCount = await this.getCardInDeckCount(
          playerId,
          row.player_cards.cardId,
        );

        return {
          ...row.player_cards,
          card: row.master_cards,
          inDeckCount,
        };
      }),
    );

    return {
      data: cardsWithDeckCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get quantity of specific card owned by player
   *
   * @param playerId - Player ID
   * @param cardId - Card ID
   * @returns Quantity owned (0 if not owned)
   */
  static async getCardQuantity(
    playerId: string,
    cardId: string,
  ): Promise<number> {
    const result = await db
      .select()
      .from(playerCards)
      .where(
        and(eq(playerCards.playerId, playerId), eq(playerCards.cardId, cardId)),
      )
      .limit(1);

    return result[0]?.numOwned || 0;
  }

  /**
   * Get count of unique cards owned by player
   *
   * @param playerId - Player ID
   * @returns Number of unique cards
   */
  static async getUniqueCardCount(playerId: string): Promise<number> {
    const result = await db
      .select({ count: count() })
      .from(playerCards)
      .where(eq(playerCards.playerId, playerId));

    return result[0]?.count || 0;
  }

  /**
   * Get count of specific card currently in player's decks
   * Counts across all decks owned by player
   *
   * @param playerId - Player ID
   * @param cardId - Card ID to count
   * @returns Total count of card in all decks
   */
  static async getCardInDeckCount(
    playerId: string,
    cardId: string,
  ): Promise<number> {
    // Get all player's decks
    const decks = await db
      .select()
      .from(playerDecks)
      .where(eq(playerDecks.playerId, playerId));

    // Count occurrences across all decks
    let totalInDecks = 0;
    for (const deck of decks) {
      const cards = await db
        .select()
        .from(deckCards)
        .where(eq(deckCards.deckId, deck.id));

      totalInDecks += cards.filter((c) => c.cardId === cardId).length;
    }

    return totalInDecks;
  }

  /**
   * Update card statistics
   *
   * @param playerId - Player ID
   * @param cardId - Card ID
   * @param stats - Statistics to update
   */
  static async updateCardStats(
    playerId: string,
    cardId: string,
    stats: {
      winCount?: number;
      loseCount?: number;
      highestHp?: number;
      highestC?: number;
      highestT?: number;
      highestX?: number;
    },
  ): Promise<{ success: boolean; message: string }> {
    const existingCard = await db
      .select()
      .from(playerCards)
      .where(
        and(eq(playerCards.playerId, playerId), eq(playerCards.cardId, cardId)),
      )
      .limit(1);

    if (!existingCard.length || !existingCard[0]) {
      return {
        success: false,
        message: "Player does not own this card",
      };
    }

    await db
      .update(playerCards)
      .set(stats)
      .where(eq(playerCards.id, existingCard[0].id));

    return {
      success: true,
      message: "Card statistics updated",
    };
  }
}
