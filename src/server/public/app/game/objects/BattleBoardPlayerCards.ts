import type { ClientCard, CardPosition } from "./BattleBoardTypes";

/**
 * BattleBoardPlayerCards
 * Manages a collection of cards for one player (player or opponent)
 * Provides derived counts and helper methods for card access
 */
export class BattleBoardPlayerCards {
  /**
   * Array of all cards for this player (30 cards total)
   * Each card knows its owner and position
   */
  public cards: ClientCard[] = [];

  /**
   * Count of cards in deck position
   */
  public get deckCount(): number {
    return this.cards.filter((c) => c.position === "deck").length;
  }

  /**
   * Count of cards in trash position
   */
  public get trashCount(): number {
    return this.cards.filter((c) => c.position === "trash").length;
  }

  /**
   * Count of cards in DP positions (dp-0 through dp-7)
   */
  public get dpCount(): number {
    return this.cards.filter((c) => c.position.startsWith("dp-")).length;
  }

  /**
   * Count of cards in hand positions (hand-0 through hand-3)
   */
  public get handCount(): number {
    return this.cards.filter((c) => c.position.startsWith("hand-")).length;
  }

  /**
   * Get all cards in deck position
   */
  public getDeckCards(): ClientCard[] {
    return this.cards.filter((c) => c.position === "deck");
  }

  /**
   * Get all cards in hand positions
   */
  public getHandCards(): ClientCard[] {
    return this.cards.filter((c) => c.position.startsWith("hand-"));
  }

  /**
   * Get card at specific position
   * @param position - Card position to search for
   * @returns Card at position or undefined if not found
   */
  public getCard(position: CardPosition): ClientCard | undefined {
    return this.cards.find((c) => c.position === position);
  }

  /**
   * Get all cards in DP positions
   */
  public getDPCards(): ClientCard[] {
    return this.cards.filter((c) => c.position.startsWith("dp-"));
  }

  /**
   * Get all cards in active positions (active-0 through active-2)
   */
  public getActiveCards(): ClientCard[] {
    return this.cards.filter((c) => c.position.startsWith("active-"));
  }

  /**
   * Get card in support position
   */
  public getSupportCard(): ClientCard | undefined {
    return this.cards.find((c) => c.position === "support");
  }

  /**
   * Get all cards in trash position
   */
  public getTrashCards(): ClientCard[] {
    return this.cards.filter((c) => c.position === "trash");
  }

  /**
   * Calculate total DP value from all DP cards
   * Sums the dpb property of all cards in DP positions
   * @returns Total DP value (sum of dpb values)
   */
  public getDPTotal(): number {
    return this.getDPCards().reduce((sum, c) => sum + c.cardData.dpb, 0);
  }

  /**
   * Get all DP cards sorted by slot number (descending)
   * Used for depth management - higher slots render behind lower slots
   * @returns DP cards sorted by slot number (dp-7, dp-6, ..., dp-1, dp-0)
   */
  public getDPCardsSorted(): ClientCard[] {
    return this.getDPCards().sort((a, b) => {
      const slotA = parseInt(a.position.split("-")[1]!);
      const slotB = parseInt(b.position.split("-")[1]!);
      return slotB - slotA; // Descending: higher slot first
    });
  }

  /**
   * Find card by unique_id
   * @param uniqueId - Unique identifier for the card
   * @returns Card with matching unique_id or undefined if not found
   */
  public getCardByUniqueId(uniqueId: string): ClientCard | undefined {
    return this.cards.find((c) => c.unique_id === uniqueId);
  }

  /**
   * Clear all cards (used when resetting the board)
   */
  public clear(): void {
    this.cards = [];
  }
}
