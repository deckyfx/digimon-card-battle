import type { MasterCard } from "@db/schema";
import {
  type InBattleCardInterface,
  CardPosition,
  type CardPosition as CardPositionType,
  CardOwner,
  type CardOwner as CardOwnerType,
  isInHand,
  isInActive,
  isInDP,
} from "./types";
import {
  CardType,
  type CardType as CardTypeType,
  CardLevel,
  type CardLevel as CardLevelType,
  CardSpecialty,
  type CardSpecialty as CardSpecialtyType,
} from "@src/types";

/**
 * InBattleCard Class
 * Represents a card instance in battle with unique identifier
 * Can be initialized from database MasterCard
 */
export class InBattleCard implements InBattleCardInterface {
  uniqueId!: string;
  position!: CardPosition;
  owner!: CardOwner;
  isDigimon!: boolean;
  isOption!: boolean;
  number!: string;
  type!: CardTypeType;
  name!: string;
  level!: CardLevelType;
  specialty!: CardSpecialtyType;
  hp!: number;
  dpr!: number;
  dpb!: number;
  cAttack!: string;
  cPow!: number;
  tAttack!: string;
  tPow!: number;
  xAttack!: string;
  xPow!: number;
  xEffect!: string;
  xEffectSpeed!: number;
  xEffectScript!: string;
  xEffectIsJamming!: boolean;
  xEffectChangesAttack!: boolean;
  support!: string;
  supportSpeed!: number;
  supportScript!: string;
  supportEffectIsJamming!: boolean;
  supportEffectChangesAttack!: boolean;
  isPartner!: boolean;
  imgSrc!: string;

  /**
   * Create InBattleCard from MasterCard
   * @param masterCard - Card data from database
   * @param uniqueId - Optional unique identifier (if not provided, uses card number)
   * @param position - Optional card position (defaults to CardPosition.Deck)
   * @param owner - Optional card owner (defaults to CardOwner.Me)
   */
  constructor(
    masterCard: MasterCard,
    uniqueId?: string,
    position: CardPositionType = CardPosition.Deck,
    owner: CardOwner = CardOwner.Me
  ) {
    // Copy all properties from MasterCard
    Object.assign(this, masterCard);

    // Add computed properties
    this.isDigimon = masterCard.type !== CardType.Option;
    this.isOption = masterCard.type === CardType.Option;

    // Set battle-specific properties
    this.uniqueId = uniqueId || masterCard.number;
    this.position = position;
    this.owner = owner;
  }

  /**
   * Create InBattleCard from MasterCard with generated uniqueId
   * @param masterCard - Card data from database
   * @param playerKey - Player identifier (p1 or p2)
   * @param index - Card index in deck/collection
   * @param owner - Card owner (defaults to CardOwner.Me)
   * @returns New InBattleCard instance
   */
  static fromDBMasterCard(
    masterCard: MasterCard,
    playerKey: string,
    index: number,
    owner: CardOwner = CardOwner.Me
  ): InBattleCard {
    const uniqueId = `${masterCard.number}_${playerKey}_${index}`;
    return new InBattleCard(masterCard, uniqueId, CardPosition.Deck, owner);
  }

  /**
   * Create multiple InBattleCards from MasterCard array (deck)
   * @param deck - Array of MasterCard from database
   * @param playerKey - Player identifier (p1 or p2)
   * @param owner - Card owner (defaults to CardOwner.Me)
   * @returns Array of InBattleCard instances (all in CardPosition.Deck)
   */
  static fromDBDeck(
    deck: MasterCard[],
    playerKey: string,
    owner: CardOwner = CardOwner.Me
  ): InBattleCard[] {
    return deck.map((card, index) =>
      InBattleCard.fromDBMasterCard(card, playerKey, index, owner),
    );
  }

  /**
   * Create blank card data for face-down cards
   * @param isSupport - Whether this is a support card (shows mystery text)
   * @param position - Card position (defaults to CardPosition.Deck)
   * @param owner - Card owner (defaults to CardOwner.Opponent)
   * @returns Blank InBattleCard instance
   */
  static createBlank(
    isSupport: boolean,
    position: CardPositionType = CardPosition.Deck,
    owner: CardOwner = CardOwner.Opponent
  ): InBattleCard {
    const blankData: MasterCard = {
      number: "",
      name: "",
      level: CardLevel.None,
      type: CardType.Digimon,
      specialty: CardSpecialty.None,
      hp: 0,
      dpr: 0,
      dpb: 0,
      cAttack: "",
      cPow: 0,
      tAttack: "",
      tPow: 0,
      xAttack: "",
      xPow: 0,
      xEffect: "",
      xEffectSpeed: 0,
      xEffectScript: "",
      xEffectIsJamming: false,
      xEffectChangesAttack: false,
      support: isSupport
        ? "All Or Nothing! This card effect is mystery until it revealed."
        : "",
      supportSpeed: 0,
      supportScript: "",
      supportEffectIsJamming: false,
      supportEffectChangesAttack: false,
      isPartner: false,
      imgSrc: "",
    };
    return new InBattleCard(blankData, "", position, owner);
  }

  /**
   * Move card to a new position with validation
   * @param newPosition - Target position to move the card to
   * @returns Success object with validation info
   */
  moveTo(newPosition: CardPosition): { success: boolean; error?: string } {
    const oldPosition = this.position;

    // Validation rules
    // 1. Cannot move to same position
    if (oldPosition === newPosition) {
      return { success: false, error: "Card is already in this position" };
    }

    // 2. Deck cards can only move to hand or trash (during mulligan)
    if (oldPosition === CardPosition.Deck) {
      const validTargets: CardPositionType[] = [CardPosition.Hand0, CardPosition.Hand1, CardPosition.Hand2, CardPosition.Hand3, CardPosition.Trash];
      if (!validTargets.includes(newPosition)) {
        return { success: false, error: `Cannot move from deck to ${newPosition}` };
      }
    }

    // 3. Hand cards can move to active, dp, trash, or support
    if (isInHand(oldPosition)) {
      const validTargets: CardPositionType[] = [
        CardPosition.Active0, CardPosition.Active1, CardPosition.Active2,
        CardPosition.Dp0, CardPosition.Dp1, CardPosition.Dp2, CardPosition.Dp3, CardPosition.Dp4, CardPosition.Dp5, CardPosition.Dp6, CardPosition.Dp7,
        CardPosition.Trash,
        CardPosition.Support
      ];
      if (!validTargets.includes(newPosition)) {
        return { success: false, error: `Cannot move from hand to ${newPosition}` };
      }
    }

    // 4. Active cards can move to trash or dp
    if (isInActive(oldPosition)) {
      const validTargets: CardPositionType[] = [
        CardPosition.Dp0, CardPosition.Dp1, CardPosition.Dp2, CardPosition.Dp3, CardPosition.Dp4, CardPosition.Dp5, CardPosition.Dp6, CardPosition.Dp7,
        CardPosition.Trash
      ];
      if (!validTargets.includes(newPosition)) {
        return { success: false, error: `Cannot move from active to ${newPosition}` };
      }
    }

    // 5. DP cards can only move to trash
    if (isInDP(oldPosition)) {
      if (newPosition !== CardPosition.Trash) {
        return { success: false, error: "DP cards can only move to trash" };
      }
    }

    // 6. Support cards can only move to trash
    if (oldPosition === CardPosition.Support) {
      if (newPosition !== CardPosition.Trash) {
        return { success: false, error: "Support cards can only move to trash" };
      }
    }

    // 7. Trash cards cannot move (unless special game rule)
    if (oldPosition === CardPosition.Trash) {
      return { success: false, error: "Cards in trash cannot be moved" };
    }

    // All validation passed - update position
    this.position = newPosition;
    return { success: true };
  }

  /**
   * Convert back to plain object (for serialization)
   * @returns Plain InBattleCardInterface object
   */
  toJSON(): InBattleCardInterface {
    return { ...this };
  }
}

/**
 * Type alias for InBattleCard class instance
 * Use this when you need the instance type
 */
export type InBattleCardType = InstanceType<typeof InBattleCard>;
