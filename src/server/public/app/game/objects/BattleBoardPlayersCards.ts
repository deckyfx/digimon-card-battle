import type { ClientCard, CardOwner, CardPosition } from "./BattleBoardTypes";
import { BattleBoardPlayerCards } from "./BattleBoardPlayerCards";
import { type Card as CardData } from "../loaders/cardData";
import { UI_ZONES } from "./BattleBoardZones";
import { SLIDE_DISTANCE, ACTIVE_STACK_OFFSET } from "./BattleBoardConfig";

/**
 * BattleBoardPlayersCards
 * Wrapper class that manages both player and opponent card collections
 * Provides unified interface for accessing either player's cards
 */
export class BattleBoardPlayersCards {
  private playerCards: BattleBoardPlayerCards = new BattleBoardPlayerCards();
  private opponentCards: BattleBoardPlayerCards = new BattleBoardPlayerCards();

  /**
   * Get the card collection for a specific owner
   */
  private getCollection(owner: CardOwner): BattleBoardPlayerCards {
    return owner === "player" ? this.playerCards : this.opponentCards;
  }

  /**
   * Get the raw cards array for a specific owner
   */
  public getCards(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).cards;
  }

  /**
   * Set the cards array for a specific owner
   */
  public setCards(owner: CardOwner, cards: ClientCard[]): void {
    this.getCollection(owner).cards = cards;
  }

  /**
   * Initialize cards from deck data
   * Maps deck data to ClientCard objects with proper owner and position
   */
  public initializeCards(
    owner: CardOwner,
    deckData: (CardData & { uniqueId: string })[],
  ): void {
    const cards = deckData.map((cardData) => ({
      unique_id: cardData.uniqueId,
      cardData,
      owner,
      position: "deck" as CardPosition,
      cardObject: undefined,
    }));

    this.setCards(owner, cards);
    console.log(`✅ [BattleBoardPlayersCards] Initialized ${cards.length} ${owner} cards`);
  }

  /**
   * Get deck count for a specific owner
   */
  public getDeckCount(owner: CardOwner): number {
    return this.getCollection(owner).deckCount;
  }

  /**
   * Get trash count for a specific owner
   */
  public getTrashCount(owner: CardOwner): number {
    return this.getCollection(owner).trashCount;
  }

  /**
   * Get DP count for a specific owner
   */
  public getDPCount(owner: CardOwner): number {
    return this.getCollection(owner).dpCount;
  }

  /**
   * Get hand count for a specific owner
   */
  public getHandCount(owner: CardOwner): number {
    return this.getCollection(owner).handCount;
  }

  /**
   * Get all deck cards for a specific owner
   */
  public getDeckCards(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).getDeckCards();
  }

  /**
   * Get all hand cards for a specific owner
   */
  public getHandCards(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).getHandCards();
  }

  /**
   * Get card at specific position for a specific owner
   */
  public getCard(owner: CardOwner, position: CardPosition): ClientCard | undefined {
    return this.getCollection(owner).getCard(position);
  }

  /**
   * Get all DP cards for a specific owner
   */
  public getDPCards(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).getDPCards();
  }

  /**
   * Get all active cards for a specific owner
   */
  public getActiveCards(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).getActiveCards();
  }

  /**
   * Get support card for a specific owner
   */
  public getSupportCard(owner: CardOwner): ClientCard | undefined {
    return this.getCollection(owner).getSupportCard();
  }

  /**
   * Get all trash cards for a specific owner
   */
  public getTrashCards(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).getTrashCards();
  }

  /**
   * Calculate total DP value for a specific owner
   * Sums the dpb property of all cards in DP positions
   * @returns Total DP value (sum of dpb values)
   */
  public getDPTotal(owner: CardOwner): number {
    return this.getCollection(owner).getDPTotal();
  }

  /**
   * Get all DP cards sorted by slot number (descending) for a specific owner
   * Used for depth management - higher slots render behind lower slots
   * @returns DP cards sorted by slot number (dp-7, dp-6, ..., dp-1, dp-0)
   */
  public getDPCardsSorted(owner: CardOwner): ClientCard[] {
    return this.getCollection(owner).getDPCardsSorted();
  }

  /**
   * Find card by unique_id for a specific owner
   * @param owner - Who owns the card (player or opponent)
   * @param uniqueId - Unique identifier for the card
   * @returns Card with matching unique_id or undefined if not found
   */
  public getCardByUniqueId(owner: CardOwner, uniqueId: string): ClientCard | undefined {
    return this.getCollection(owner).getCardByUniqueId(uniqueId);
  }

  /**
   * Find card by unique_id across both players
   * Useful for EventBus handlers where we don't know the owner
   * @param uniqueId - Unique identifier for the card
   * @returns Card with matching unique_id or undefined if not found
   */
  public findCardByUniqueId(uniqueId: string): ClientCard | undefined {
    return this.getAllCards().find((c) => c.unique_id === uniqueId);
  }

  /**
   * Clear all cards for a specific owner
   */
  public clear(owner: CardOwner): void {
    this.getCollection(owner).clear();
  }

  /**
   * Clear all cards for both players
   */
  public clearAll(): void {
    this.playerCards.clear();
    this.opponentCards.clear();
  }

  /**
   * Get all cards from both players (useful for finding by unique_id)
   */
  public getAllCards(): ClientCard[] {
    return [...this.playerCards.cards, ...this.opponentCards.cards];
  }

  /**
   * Get position coordinates for a card based on its position type
   * Uses actual UI_ZONES coordinates and calculates center point
   * @param position - The card position (deck, hand-0, active-1, etc.)
   * @param owner - Who owns the card (player or opponent)
   * @param playerSupportVisible - Whether player support card is visible
   * @param opponentSupportVisible - Whether opponent support card is visible
   * @returns {x, y} coordinates for the card (center point of zone)
   */
  public getCardCoordinateByPosition(
    position: CardPosition,
    owner: CardOwner,
    playerSupportVisible: boolean,
    opponentSupportVisible: boolean,
  ): { x: number; y: number } {
    // Helper to calculate center point of zone with optional offset
    const getCenter = (
      zone: { x: number; y: number; width: number; height: number },
      xOffset: number = 0,
    ) => ({
      x: zone.x + zone.width / 2 + xOffset,
      y: zone.y + zone.height / 2,
    });

    // Player positions (bottom area)
    if (owner === "player") {
      if (position === "deck") return getCenter(UI_ZONES.PLAYER_DECK_PILE);
      if (position === "trash") return getCenter(UI_ZONES.PLAYER_TRASH_PILE);
      if (position === "support")
        return getCenter(UI_ZONES.PLAYER_SUPPORT_SLOT);

      // Hand positions (4 slots)
      if (position === "hand-0") return getCenter(UI_ZONES.PLAYER_HAND_1);
      if (position === "hand-1") return getCenter(UI_ZONES.PLAYER_HAND_2);
      if (position === "hand-2") return getCenter(UI_ZONES.PLAYER_HAND_3);
      if (position === "hand-3") return getCenter(UI_ZONES.PLAYER_HAND_4);

      // Active positions - slide left when player support visible, stack horizontally (right-ward)
      // active-0: -15, active-1: -5, active-2: +5 (each card shifts right by 10)
      const playerOffset = playerSupportVisible ? -SLIDE_DISTANCE : 0;
      if (position === "active-0")
        return getCenter(
          UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD,
          playerOffset - 12,
        );
      if (position === "active-1")
        return getCenter(
          UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD,
          playerOffset - 12 + ACTIVE_STACK_OFFSET,
        );
      if (position === "active-2")
        return getCenter(
          UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD,
          playerOffset - 12 + ACTIVE_STACK_OFFSET * 2,
        );

      // DP positions - slide left when player support visible
      if (position.startsWith("dp-"))
        return getCenter(UI_ZONES.PLAYER_ACTIVE_DP_PILE, playerOffset);
    }

    // Opponent positions (top area)
    if (owner === "opponent") {
      if (position === "deck") return getCenter(UI_ZONES.OPPONENT_DECK_PILE);
      if (position === "trash") return getCenter(UI_ZONES.OPPONENT_TRASH_PILE);
      if (position === "support")
        return getCenter(UI_ZONES.OPPONENT_SUPPORT_SLOT);

      // Hand positions (4 slots)
      if (position === "hand-0") return getCenter(UI_ZONES.OPPONENT_HAND_1);
      if (position === "hand-1") return getCenter(UI_ZONES.OPPONENT_HAND_2);
      if (position === "hand-2") return getCenter(UI_ZONES.OPPONENT_HAND_3);
      if (position === "hand-3") return getCenter(UI_ZONES.OPPONENT_HAND_4);

      // Active positions - slide right when opponent support visible, stack horizontally (left-ward)
      // active-0: +15, active-1: +5, active-2: -5 (each card shifts left by 10)
      const opponentOffset = opponentSupportVisible ? SLIDE_DISTANCE : 0;
      if (position === "active-0")
        return getCenter(UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD, opponentOffset);
      if (position === "active-1")
        return getCenter(
          UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD,
          opponentOffset - ACTIVE_STACK_OFFSET,
        );
      if (position === "active-2")
        return getCenter(
          UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD,
          opponentOffset - ACTIVE_STACK_OFFSET * 2,
        );

      // DP positions - slide right when opponent support visible
      if (position.startsWith("dp-"))
        return getCenter(UI_ZONES.OPPONENT_ACTIVE_DP_PILE, opponentOffset);
    }

    // Default fallback
    return { x: 640, y: 360 };
  }
}
