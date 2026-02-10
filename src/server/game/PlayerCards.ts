import type { InBattleCardType } from "./InBattleCard";
import { CardPosition, type CardPosition as CardPositionType, isInHand, isInActive, isInDP, getHandPosition, getActivePosition } from "./types";
import { isDigivolveOptionCard } from "@src/system/PartnerConfig";
import { CardLevel, CardType } from "@src/types";

/**
 * PlayerCards
 * Manages a collection of cards for one player (me or opponent)
 * Provides derived counts and helper methods for card access
 */
export class PlayerCards {
  /**
   * Array of all cards for this player (30 cards total)
   * Each card knows its owner and position
   */
  public cards: InBattleCardType[] = [];

  /**
   * Count of cards in deck position
   */
  public get deckCount(): number {
    return this.cards.filter((c) => c.position === CardPosition.Deck).length;
  }

  /**
   * Count of cards in trash position
   */
  public get trashCount(): number {
    return this.cards.filter((c) => c.position === CardPosition.Trash).length;
  }

  /**
   * Count of cards in DP positions (dp-0 through dp-7)
   */
  public get dpCount(): number {
    return this.cards.filter((c) => isInDP(c.position)).length;
  }

  /**
   * Count of cards in hand positions (hand-0 through hand-3)
   */
  public get handCount(): number {
    return this.cards.filter((c) => isInHand(c.position)).length;
  }

  /**
   * Get all cards in deck position
   */
  public getDeckCards(): InBattleCardType[] {
    return this.cards.filter((c) => c.position === CardPosition.Deck);
  }

  /**
   * Get all cards in hand positions
   */
  public getHandCards(): InBattleCardType[] {
    return this.cards.filter((c) => isInHand(c.position));
  }

  /**
   * Get card at specific position
   * @param position - Card position to search for
   * @returns Card at position or undefined if not found
   */
  public getCard(position: CardPosition): InBattleCardType | undefined {
    return this.cards.find((c) => c.position === position);
  }

  /**
   * Get all cards in DP positions
   */
  public getDPCards(): InBattleCardType[] {
    return this.cards.filter((c) => isInDP(c.position));
  }

  /**
   * Get all cards in active positions (active-0 through active-2)
   */
  public getActiveCards(): InBattleCardType[] {
    return this.cards.filter((c) => isInActive(c.position));
  }

  /**
   * Get the topmost active Digimon card
   * Searches active-0, active-1, active-2 in order and returns first occupied slot
   * @returns Topmost active Digimon or undefined if no active Digimon
   */
  public getTopActiveDigimon(): InBattleCardType | undefined {
    for (let i = 0; i < 3; i++) {
      const position = getActivePosition(i);
      const card = this.getCard(position);
      if (card && card.type === CardType.Digimon) {
        return card;
      }
    }
    return undefined;
  }

  /**
   * Get card in support position
   */
  public getSupportCard(): InBattleCardType | undefined {
    return this.cards.find((c) => c.position === CardPosition.Support);
  }

  /**
   * Get all cards in trash position
   */
  public getTrashCards(): InBattleCardType[] {
    return this.cards.filter((c) => c.position === CardPosition.Trash);
  }

  /**
   * Calculate total DP value from all DP cards
   * Sums the dpb property of all cards in DP positions
   * @returns Total DP value (sum of dpb values)
   */
  public getDPTotal(): number {
    return this.getDPCards().reduce((sum, c) => sum + c.dpb, 0);
  }

  /**
   * Get all DP cards sorted by slot number (descending)
   * Used for depth management - higher slots render behind lower slots
   * @returns DP cards sorted by slot number (dp-7, dp-6, ..., dp-1, dp-0)
   */
  public getDPCardsSorted(): InBattleCardType[] {
    return this.getDPCards().sort((a, b) => {
      const slotA = parseInt(a.position.split("-")[1]!);
      const slotB = parseInt(b.position.split("-")[1]!);
      return slotB - slotA; // Descending: higher slot first
    });
  }

  /**
   * Find card by uniqueId
   * @param uniqueId - Unique identifier for the card
   * @returns Card with matching uniqueId or undefined if not found
   */
  public getCardByUniqueId(uniqueId: string): InBattleCardType | undefined {
    return this.cards.find((c) => c.uniqueId === uniqueId);
  }

  /**
   * Draw a card from deck to hand slot with validation
   * @param handSlot - Hand slot number (1-4)
   * @returns Success object with card or error
   */
  public drawCardToHand(handSlot: number): {
    success: boolean;
    card?: InBattleCardType;
    error?: string;
  } {
    // Validate hand slot number
    if (handSlot < 1 || handSlot > 4) {
      return { success: false, error: "Invalid hand slot (must be 1-4)" };
    }

    // Check if deck has cards
    const deckCards = this.getDeckCards();
    if (deckCards.length === 0) {
      return { success: false, error: "Deck is empty" };
    }

    // Check if target hand slot is occupied
    const targetPosition = getHandPosition(handSlot - 1);
    const existingCard = this.getCard(targetPosition);
    if (existingCard) {
      return {
        success: false,
        error: `Hand slot ${handSlot} is already occupied`,
      };
    }

    // Get top card from deck (last index is top, for O(1) pop and natural render order)
    const card = deckCards[deckCards.length - 1];
    if (!card) {
      return { success: false, error: "Failed to get card from deck" };
    }

    // Move card from deck to hand
    const moveResult = card.moveTo(targetPosition);
    if (!moveResult.success) {
      return { success: false, error: moveResult.error };
    }

    return { success: true, card };
  }

  /**
   * Discard a card from hand to trash with validation
   * @param handSlot - Hand slot number (1-4)
   * @returns Success object with error if failed
   */
  public discardFromHand(handSlot: number): {
    success: boolean;
    error?: string;
  } {
    // Validate hand slot number
    if (handSlot < 1 || handSlot > 4) {
      return { success: false, error: "Invalid hand slot (must be 1-4)" };
    }

    // Get card at hand slot
    const card = this.getCard(getHandPosition(handSlot - 1));
    if (!card) {
      return { success: false, error: `No card in hand slot ${handSlot}` };
    }

    // Move card to trash
    const moveResult = card.moveTo(CardPosition.Trash);
    if (!moveResult.success) {
      return { success: false, error: moveResult.error };
    }

    return { success: true };
  }

  /**
   * Get available positions where support can be played from
   * Returns occupied hand slots + deck (if deck has cards)
   * @returns Array of positions
   */
  public getPossibleSupportPositions(): CardPosition[] {
    const positions: CardPosition[] = [];

    // Add all occupied hand slots (hand-0 through hand-3)
    for (let i = 0; i < 4; i++) {
      const position = getHandPosition(i);
      if (this.getCard(position)) {
        positions.push(position);
      }
    }

    // Add deck if it has cards
    if (this.deckCount > 0) {
      positions.push(CardPosition.Deck);
    }

    return positions;
  }

  /**
   * Get hand positions that contain Digimon cards
   * Returns hand slots where Digimon can be played as active
   * @returns Array of positions
   */
  public getPossibleActiveDigimon(): CardPosition[] {
    const positions: CardPosition[] = [];

    // Check all hand slots for Digimon cards
    for (let i = 0; i < 4; i++) {
      const position = getHandPosition(i);
      const card = this.getCard(position);
      if (card && card.type === CardType.Digimon) {
        positions.push(position);
      }
    }

    return positions;
  }

  /**
   * Get hand positions that contain Digimon cards for DP placement
   * Same as getPossibleActiveDigimon (only Digimon can be placed in DP)
   * @returns Array of positions
   */
  public getPossibleDP(): CardPosition[] {
    return this.getPossibleActiveDigimon();
  }

  /**
   * Get hand positions that contain Digivolve option cards
   * Returns hand slots with option cards that are digivolve cards (using PartnerConfig)
   * @returns Array of positions
   */
  public getPossibleDigivolveOption(): CardPosition[] {
    const positions: CardPosition[] = [];

    // Check all hand slots for Digivolve option cards
    for (let i = 0; i < 4; i++) {
      const position = getHandPosition(i);
      const card = this.getCard(position);
      if (
        card &&
        card.type === CardType.Option &&
        isDigivolveOptionCard(card.number)
      ) {
        positions.push(position);
      }
    }

    return positions;
  }

  /**
   * Get hand positions with Digimon cards that can digivolve from current active Digimon
   * @param options - Digivolution rule options
   * @param options.bypassDP - Skip DP requirement check (dpb >= dpr)
   * @param options.bypassSpeciality - Skip specialty matching check
   * @param options.forceUltimate - Force R → U digivolution (active must be R, hand must be U)
   * @param options.sameLevel - Hand digimon must be same level as active digimon
   * @returns Array of positions
   */
  public getPossibleDigivolveDigimon(
    options: {
      bypassDP?: boolean;
      bypassSpeciality?: boolean;
      forceUltimate?: boolean;
      sameLevel?: boolean;
    } = {},
  ): CardPosition[] {
    const {
      bypassDP = false,
      bypassSpeciality = false,
      forceUltimate = false,
      sameLevel = false,
    } = options;

    const positions: CardPosition[] = [];

    // Get the topmost active Digimon
    const activeDigimon = this.getTopActiveDigimon();
    if (!activeDigimon) {
      return positions; // No active Digimon to digivolve from
    }

    // Get active Digimon's level and specialty
    const activeLevel = activeDigimon.level;
    const activeSpecialty = activeDigimon.specialty;

    // Get total DP (sum of all DP cards' dpb values)
    const totalDP = this.getDPTotal();

    // Check all hand slots for valid digivolution candidates
    for (let i = 0; i < 4; i++) {
      const position = getHandPosition(i);
      const handCard = this.getCard(position);

      // Skip if no card or not a Digimon
      if (!handCard || handCard.type !== CardType.Digimon) {
        continue;
      }

      // Rule: forceUltimate - active must be R, hand must be U
      if (forceUltimate) {
        if (activeLevel !== CardLevel.R || handCard.level !== CardLevel.U) {
          continue;
        }
      }

      // Rule: sameLevel - hand must match active level
      if (sameLevel) {
        if (handCard.level !== activeLevel) {
          continue;
        }
      }

      // Rule: Normal level progression (if not forceUltimate or sameLevel)
      if (!forceUltimate && !sameLevel) {
        let validLevel = false;
        if (activeLevel === CardLevel.R && handCard.level === CardLevel.C) {
          validLevel = true;
        } else if (
          activeLevel === CardLevel.C &&
          handCard.level === CardLevel.U
        ) {
          validLevel = true;
        }
        if (!validLevel) {
          continue;
        }
      }

      // Rule: Specialty must match (unless bypassed)
      if (!bypassSpeciality) {
        if (handCard.specialty !== activeSpecialty) {
          continue;
        }
      }

      // Rule: Hand card's dpb must be >= active card's dpr (unless bypassed)
      if (!bypassDP) {
        if (totalDP < activeDigimon.dpr) {
          continue;
        }
      }

      // All checks passed - add to valid positions
      positions.push(position);
    }

    return positions;
  }

  /**
   * Clear all cards (used when resetting the board)
   */
  public clear(): void {
    this.cards = [];
  }
}
