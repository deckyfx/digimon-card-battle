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
  readonly faceDown: boolean; // Server-controlled: true = show as face-down card back until revealed

  private constructor(data: ISupportCardValue) {
    this.cardId = data.cardId;
    this.cardName = data.cardName;
    this.effect = data.effect;
    this.effectScript = data.effectScript;
    this.effectSpeed = data.effectSpeed;
    this.effectIsJamming = data.effectIsJamming;
    this.effectChangesAttack = data.effectChangesAttack;
    this.voided = data.voided;
    this.faceDown = data.faceDown;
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
      faceDown: false,
    });
  }

  /**
   * Create SupportCardValue from database card data (revealed)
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
      faceDown: false,
    });
  }

  /**
   * Create hidden support card (for deck/hand picks before revealing)
   * Stores effect data internally but sends cardId: null to client
   * Client will render card back when cardId is null
   */
  static hiddenSupport(card: CardData): SupportCardValue {
    return new SupportCardValue({
      cardId: null, // Hidden - client shows card back
      cardName: null,
      effect: null,
      effectScript: card.supportScript || "", // Store for execution
      effectSpeed: card.supportSpeed || 0, // Store for execution
      effectIsJamming: !!card.supportEffectIsJamming,
      effectChangesAttack: !!card.supportEffectChangesAttack,
      voided: false,
      faceDown: true, // Still keep flag for internal tracking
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
      faceDown: this.faceDown,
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
    sfd: boolean;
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
      sfd: this.faceDown,
    };
  }
}
