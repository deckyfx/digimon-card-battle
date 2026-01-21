import { db } from "@src/db";
import { playerCards, masterCards } from "@src/db/schema";
import { eq, and, count } from "drizzle-orm";
import type { PlayerCard, MasterCard } from "@src/db/schema";

/**
 * PlayerCardStore
 * Handles all player card collection operations with business logic
 */
export class PlayerCardStore {
  /**
   * Maximum unique cards a player can own
   */
  private static readonly MAX_UNIQUE_CARDS = 6;

  /**
   * Add cards to player's collection
   * Enforces max 6 unique cards rule
   *
   * @param playerId - Player ID
   * @param cardId - Card ID to add
   * @param quantity - Quantity to add (default: 1)
   * @returns Success status with message
   * @throws Error if max unique cards exceeded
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

      await db
        .update(playerCards)
        .set({ numOwned: newQuantity })
        .where(eq(playerCards.id, card.id));

      return {
        success: true,
        message: `Added ${quantity}x to existing card (total: ${newQuantity})`,
      };
    } else {
      // Check unique card limit before inserting new card
      const uniqueCardCount = await db
        .select({ count: count() })
        .from(playerCards)
        .where(eq(playerCards.playerId, playerId));

      const currentCount = uniqueCardCount[0]?.count || 0;

      if (currentCount >= this.MAX_UNIQUE_CARDS) {
        return {
          success: false,
          message: `Cannot add new card. Player already has maximum of ${this.MAX_UNIQUE_CARDS} unique cards.`,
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
    const newQuantity = card.numOwned - quantity;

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
   * Get all cards owned by player with full card details
   *
   * @param playerId - Player ID
   * @returns Array of player cards with master card details
   */
  static async getPlayerCards(
    playerId: string,
  ): Promise<Array<PlayerCard & { card: MasterCard }>> {
    const cards = await db
      .select()
      .from(playerCards)
      .leftJoin(masterCards, eq(playerCards.cardId, masterCards.number))
      .where(eq(playerCards.playerId, playerId));

    return cards.map((row) => ({
      ...row.player_cards,
      card: row.master_cards!,
    }));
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
   * Check if player can add a new unique card
   *
   * @param playerId - Player ID
   * @returns True if player can add more unique cards
   */
  static async canAddUniqueCard(playerId: string): Promise<boolean> {
    const currentCount = await this.getUniqueCardCount(playerId);
    return currentCount < this.MAX_UNIQUE_CARDS;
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
