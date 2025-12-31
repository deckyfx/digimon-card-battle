import { db, masterCards as masterCardsTable, type MasterCardRow } from "../db";
import { PARTNER_ARMORS } from "./PartnerConfig";

/**
 * Card interface matching the database schema
 */
interface Card {
  readonly type: "digimon" | "option";
  readonly name: string;
  readonly number: string;
  readonly level: string;
  readonly specialty: string;
  readonly hp: number;
  readonly dpr: number; // Digivolve Point Required
  readonly dpb: number; // Digivolve Point Bonus
  readonly cAttack: string;
  readonly cPow: number;
  readonly tAttack: string;
  readonly tPow: number;
  readonly xAttack: string;
  readonly xPow: number;
  readonly xEffect: string;
  readonly xEffectSpeed: number;
  readonly support: string;
  readonly supportSpeed: number;
  readonly isPartner: boolean;
  readonly imgSrc: string;
  readonly isDigimon: boolean;
  readonly isOption: boolean;
}

/**
 * Converts a database row to a Card object
 */
function rowToCard(row: MasterCardRow): Card {
  return {
    type: row.type as "digimon" | "option",
    name: row.name,
    number: row.number,
    level: row.level,
    specialty: row.specialty,
    hp: row.hp,
    dpr: row.dpr,
    dpb: row.dpb,
    cAttack: row.cAttack,
    cPow: row.cPow,
    tAttack: row.tAttack,
    tPow: row.tPow,
    xAttack: row.xAttack,
    xPow: row.xPow,
    xEffect: row.xEffect,
    xEffectSpeed: row.xEffectSpeed,
    support: row.support,
    supportSpeed: row.supportSpeed,
    isPartner: row.isPartner,
    imgSrc: row.imgSrc,
    isDigimon: row.type === "digimon",
    isOption: row.type === "option",
  };
}

/**
 * Master collection of all cards loaded from the database.
 * Provides lookup methods for accessing cards by number.
 */
class MasterCards {
  private readonly __cards: Map<string, Card>;
  private readonly __partnerArmors: Map<string, string[]>;

  constructor() {
    this.__cards = new Map();
    this.__partnerArmors = new Map(Object.entries(PARTNER_ARMORS));
    this.loadCards();
  }

  /**
   * Loads all cards from the database
   */
  private loadCards(): void {
    const rows = db.select().from(masterCardsTable).all();
    for (const row of rows) {
      const card = rowToCard(row);
      this.__cards.set(card.number, card);
    }
  }

  /**
   * Gets a card by its number (e.g., "000", "001", or 0, 1)
   * @param num - Card number as string (with leading zeros) or number
   * @returns The card if found, undefined otherwise
   */
  cardByNum(num: number | string): Card | undefined {
    const numStr = typeof num === "number" ? num.toString().padStart(3, "0") : num.padStart(3, "0");
    return this.__cards.get(numStr);
  }

  /**
   * Gets all cards (Map maintains insertion order from database)
   */
  get all(): Card[] {
    return Array.from(this.__cards.values());
  }

  /**
   * Gets the total number of cards
   */
  get count(): number {
    return this.__cards.size;
  }

  /**
   * Gets all Digimon cards
   */
  get digimonCards(): Card[] {
    return this.all.filter((card) => card.isDigimon);
  }

  /**
   * Gets all Option cards
   */
  get optionCards(): Card[] {
    return this.all.filter((card) => card.isOption);
  }

  /**
   * Gets armor card IDs unlocked by a partner card
   * @param partnerCardId - The partner card ID
   * @returns Array of armor card IDs, or empty array if not a partner
   */
  getPartnerArmors(partnerCardId: string): string[] {
    return this.__partnerArmors.get(partnerCardId) ?? [];
  }

  /**
   * Checks if a card is a partner that unlocks armors
   * @param cardId - The card ID to check
   */
  isPartnerWithArmors(cardId: string): boolean {
    return this.__partnerArmors.has(cardId);
  }

  /**
   * Gets all partner card IDs that have armors
   */
  get partnerCardIds(): string[] {
    return Array.from(this.__partnerArmors.keys());
  }

  /**
   * Gets all armor card IDs (all cards unlocked by partners)
   */
  get allArmorCardIds(): string[] {
    const armors = new Set<string>();
    for (const armorList of this.__partnerArmors.values()) {
      for (const armorId of armorList) {
        armors.add(armorId);
      }
    }
    return Array.from(armors);
  }
}

/** Singleton instance of MasterCards */
const masterCards = new MasterCards();

export { MasterCards, masterCards };
export type { Card };
