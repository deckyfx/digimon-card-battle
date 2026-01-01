/**
 * SupportCardValue - Immutable value object for support card data
 *
 * Represents support card effect information and state.
 * Tracks whether support was voided by opponent's jamming.
 */
import type { ISupportCardValue } from "../interfaces";
import type { masterCards } from "../../../db/schema";

type CardData = typeof masterCards.$inferSelect;

/**
 * Immutable support card value object
 */
export class SupportCardValue implements ISupportCardValue {
  readonly cardId: string | null; // Card no (string)
  readonly cardName: string | null;
  readonly effect: string | null;
  readonly effectScript: string;
  readonly effectSpeed: number;
  readonly effectIsJamming: boolean;
  readonly effectChangesAttack: boolean;
  readonly voided: boolean; // Support effect was voided by opponent jamming

  private constructor(data: ISupportCardValue) {
    this.cardId = data.cardId;
    this.cardName = data.cardName;
    this.effect = data.effect;
    this.effectScript = data.effectScript;
    this.effectSpeed = data.effectSpeed;
    this.effectIsJamming = data.effectIsJamming;
    this.effectChangesAttack = data.effectChangesAttack;
    this.voided = data.voided;
  }

  /**
   * Create empty support card (no support active)
   */
  static empty(): SupportCardValue {
    return new SupportCardValue({
      cardId: null,
      cardName: null,
      effect: null,
      effectScript: "",
      effectSpeed: 0,
      effectIsJamming: false,
      effectChangesAttack: false,
      voided: false,
    });
  }

  /**
   * Create SupportCardValue from database card data
   */
  static fromCardData(card: CardData): SupportCardValue {
    return new SupportCardValue({
      cardId: card.number, // Card no (string)
      cardName: card.name,
      effect: card.support,
      effectScript: card.supportScript || "",
      effectSpeed: card.supportSpeed || 0,
      effectIsJamming: !!card.supportEffectIsJamming,
      effectChangesAttack: !!card.supportEffectChangesAttack,
      voided: false,
    });
  }

  /**
   * Create SupportCardValue for "all or nothing" cards
   * These cards have no support effect - they're used to boost DP instead
   */
  static allOrNothing(card: CardData): SupportCardValue {
    return new SupportCardValue({
      cardId: card.number, // Card no (string)
      cardName: card.name,
      effect: null, // No support effect for all-or-nothing
      effectScript: "",
      effectSpeed: 0,
      effectIsJamming: false,
      effectChangesAttack: false,
      voided: false,
    });
  }

  /**
   * Create new instance with voided flag set
   */
  withVoided(voided: boolean): SupportCardValue {
    return new SupportCardValue({
      ...this,
      voided,
    });
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON(): ISupportCardValue {
    return {
      cardId: this.cardId,
      cardName: this.cardName,
      effect: this.effect,
      effectScript: this.effectScript,
      effectSpeed: this.effectSpeed,
      effectIsJamming: this.effectIsJamming,
      effectChangesAttack: this.effectChangesAttack,
      voided: this.voided,
    };
  }

  /**
   * Convert to packed format for MessagePack
   */
  toPacked(): {
    sid: string | null;
    sn: string | null;
    se: string | null;
    ses: string;
    sespd: number;
    sej: boolean;
    seca: boolean;
    sv: boolean;
  } {
    return {
      sid: this.cardId,
      sn: this.cardName,
      se: this.effect,
      ses: this.effectScript,
      sespd: this.effectSpeed,
      sej: this.effectIsJamming,
      seca: this.effectChangesAttack,
      sv: this.voided,
    };
  }
}
