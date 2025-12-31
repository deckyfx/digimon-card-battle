import { masterCards, type Card } from "./MasterCards";
import { PARTNER_ARMORS } from "./PartnerConfig";

/**
 * Represents a player's partner Digimon with growth/progression stats.
 * Partner stats can exceed master card base stats through leveling.
 * Partners can armor digivolve into available armor forms.
 */
class PlayerPartner {
  readonly id: string;
  readonly cardId: string;
  readonly obtainedAt: Date;
  updatedAt: Date;

  // Progression
  level: number;
  exp: number;

  // Combat stats (can grow beyond base)
  hp: number;
  dpr: number;
  dpb: number;
  cPow: number;
  tPow: number;
  xPow: number;

  // These may be modified by DigiParts later
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;

  // Armor digivolution
  private _availableArmors: string[];
  private _activeArmorId: string | null;

  /** Experience required per level (we'll define progression later) */
  static readonly EXP_PER_LEVEL = 100;

  /** Maximum partner level */
  static readonly MAX_LEVEL = 99;

  /**
   * Creates a PlayerPartner from a partner card
   * @param cardId - The partner card ID (must be a valid partner)
   * @param id - Optional UUID (auto-generated if not provided)
   */
  constructor(cardId: string, id?: string) {
    const card = masterCards.cardByNum(cardId);
    if (!card) {
      throw new Error(`Card not found: ${cardId}`);
    }
    if (!card.isPartner) {
      throw new Error(`Card ${cardId} is not a partner card`);
    }

    this.id = id ?? crypto.randomUUID();
    this.cardId = cardId;
    this.obtainedAt = new Date();
    this.updatedAt = new Date();

    // Start at level 1 with 0 exp
    this.level = 1;
    this.exp = 0;

    // Initialize stats from master card base values
    this.hp = card.hp;
    this.dpr = card.dpr;
    this.dpb = card.dpb;
    this.cPow = card.cPow;
    this.tPow = card.tPow;
    this.xPow = card.xPow;

    // Copy effects (may be modified by DigiParts later)
    this.xEffect = card.xEffect;
    this.xEffectSpeed = card.xEffectSpeed;
    this.support = card.support;
    this.supportSpeed = card.supportSpeed;

    // Initialize armor options
    this._availableArmors = PARTNER_ARMORS[cardId] ?? [];
    this._activeArmorId = null;
  }

  /**
   * Gets the base partner card data from master cards
   */
  get baseCard(): Card | undefined {
    return masterCards.cardByNum(this.cardId);
  }

  /**
   * Gets the partner's name from the master card
   */
  get name(): string {
    return this.baseCard?.name ?? "Unknown";
  }

  /**
   * Gets available armor forms this partner can digivolve into
   */
  get availableArmors(): string[] {
    return [...this._availableArmors];
  }

  /**
   * Gets the currently active armor ID (null if in base form)
   */
  get activeArmorId(): string | null {
    return this._activeArmorId;
  }

  /**
   * Checks if partner is currently in armor form
   */
  get isArmorDigivolved(): boolean {
    return this._activeArmorId !== null;
  }

  /**
   * Gets the active armor card data (if armor digivolved)
   */
  get activeArmorCard(): Card | undefined {
    if (!this._activeArmorId) return undefined;
    return masterCards.cardByNum(this._activeArmorId);
  }

  /**
   * Gets current form's name (base or armor)
   */
  get currentFormName(): string {
    if (this._activeArmorId) {
      return this.activeArmorCard?.name ?? "Unknown Armor";
    }
    return this.name;
  }

  /**
   * Gets experience needed to reach next level
   */
  get expToNextLevel(): number {
    return this.level * PlayerPartner.EXP_PER_LEVEL;
  }

  /**
   * Gets effective combat stats (considers armor digivolution)
   * When armor digivolved, uses armor's attack names but partner's power levels
   * Attack names always come from master card (base or armor form)
   */
  getEffectiveStats(): PartnerCombatStats {
    const base = this.baseCard;

    if (this._activeArmorId) {
      const armor = this.activeArmorCard;
      if (armor) {
        // Armor form: use armor's attacks but boosted power from partner growth
        return {
          hp: armor.hp + (this.hp - (base?.hp ?? 0)),
          dpr: armor.dpr + (this.dpr - (base?.dpr ?? 0)),
          dpb: armor.dpb + (this.dpb - (base?.dpb ?? 0)),
          cAttack: armor.cAttack,
          cPow: armor.cPow + (this.cPow - (base?.cPow ?? 0)),
          tAttack: armor.tAttack,
          tPow: armor.tPow + (this.tPow - (base?.tPow ?? 0)),
          xAttack: armor.xAttack,
          xPow: armor.xPow + (this.xPow - (base?.xPow ?? 0)),
          xEffect: this.xEffect || armor.xEffect, // Partner's modified effect or armor's
          xEffectSpeed: this.xEffectSpeed || armor.xEffectSpeed,
          support: this.support || armor.support,
          supportSpeed: this.supportSpeed || armor.supportSpeed,
        };
      }
    }

    // Base form: use partner's grown stats, attack names from master card
    return {
      hp: this.hp,
      dpr: this.dpr,
      dpb: this.dpb,
      cAttack: base?.cAttack ?? "",
      cPow: this.cPow,
      tAttack: base?.tAttack ?? "",
      tPow: this.tPow,
      xAttack: base?.xAttack ?? "",
      xPow: this.xPow,
      xEffect: this.xEffect,
      xEffectSpeed: this.xEffectSpeed,
      support: this.support,
      supportSpeed: this.supportSpeed,
    };
  }

  /**
   * Armor digivolve to a specific armor form
   * @param armorId - The armor card ID to digivolve into
   * @returns true if successful, false if armor not available
   */
  armorDigivolve(armorId: string): boolean {
    if (!this._availableArmors.includes(armorId)) {
      return false;
    }
    this._activeArmorId = armorId;
    this.updatedAt = new Date();
    return true;
  }

  /**
   * Revert from armor form back to base partner form
   */
  deDigivolve(): void {
    this._activeArmorId = null;
    this.updatedAt = new Date();
  }

  /**
   * Add experience points and handle leveling up
   * @param amount - Experience points to add
   * @returns Number of levels gained
   */
  addExp(amount: number): number {
    if (this.level >= PlayerPartner.MAX_LEVEL) return 0;

    this.exp += amount;
    this.updatedAt = new Date();
    let levelsGained = 0;

    while (this.exp >= this.expToNextLevel && this.level < PlayerPartner.MAX_LEVEL) {
      this.exp -= this.expToNextLevel;
      this.levelUp();
      levelsGained++;
    }

    // Cap exp at max level
    if (this.level >= PlayerPartner.MAX_LEVEL) {
      this.exp = 0;
    }

    return levelsGained;
  }

  /**
   * Level up the partner, increasing stats
   * Called internally by addExp
   */
  private levelUp(): void {
    this.level++;

    // Stat growth per level (can be customized later)
    // For now: +10 HP, +1-2 to power stats per level
    this.hp += 10;
    this.dpr += 1;
    this.dpb += 1;
    this.cPow += Math.floor(Math.random() * 2) + 1; // +1 or +2
    this.tPow += Math.floor(Math.random() * 2) + 1;
    this.xPow += Math.floor(Math.random() * 2) + 1;
  }

  /**
   * Serializes the PlayerPartner to a plain object for JSON storage
   */
  toJSON(): PlayerPartnerData {
    return {
      id: this.id,
      cardId: this.cardId,
      obtainedAt: this.obtainedAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      level: this.level,
      exp: this.exp,
      hp: this.hp,
      dpr: this.dpr,
      dpb: this.dpb,
      cPow: this.cPow,
      tPow: this.tPow,
      xPow: this.xPow,
      xEffect: this.xEffect,
      xEffectSpeed: this.xEffectSpeed,
      support: this.support,
      supportSpeed: this.supportSpeed,
      activeArmorId: this._activeArmorId,
    };
  }

  /**
   * Creates a PlayerPartner from serialized data
   */
  static fromJSON(data: PlayerPartnerData): PlayerPartner {
    const partner = new PlayerPartner(data.cardId, data.id);

    // Override auto-set values with saved data
    (partner as { obtainedAt: Date }).obtainedAt = new Date(data.obtainedAt);
    partner.updatedAt = new Date(data.updatedAt);
    partner.level = data.level;
    partner.exp = data.exp;
    partner.hp = data.hp;
    partner.dpr = data.dpr;
    partner.dpb = data.dpb;
    partner.cPow = data.cPow;
    partner.tPow = data.tPow;
    partner.xPow = data.xPow;
    partner.xEffect = data.xEffect;
    partner.xEffectSpeed = data.xEffectSpeed;
    partner.support = data.support;
    partner.supportSpeed = data.supportSpeed;
    partner._activeArmorId = data.activeArmorId;

    return partner;
  }

  /**
   * Custom inspect for Bun/Node console.log
   */
  [Symbol.for("nodejs.util.inspect.custom")](): object {
    return {
      id: this.id,
      cardId: this.cardId,
      name: this.name,
      obtainedAt: this.obtainedAt,
      updatedAt: this.updatedAt,
      level: this.level,
      exp: `${this.exp}/${this.expToNextLevel}`,
      hp: this.hp,
      dpr: this.dpr,
      dpb: this.dpb,
      cPow: this.cPow,
      tPow: this.tPow,
      xPow: this.xPow,
      isArmorDigivolved: this.isArmorDigivolved,
      activeArmor: this.activeArmorCard?.name ?? null,
      availableArmors: this._availableArmors,
    };
  }
}

/**
 * Combat stats structure for battle calculations
 */
interface PartnerCombatStats {
  hp: number;
  dpr: number;
  dpb: number;
  cAttack: string;
  cPow: number;
  tAttack: string;
  tPow: number;
  xAttack: string;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
}

/**
 * Serializable PlayerPartner data structure
 */
interface PlayerPartnerData {
  id: string;
  cardId: string;
  obtainedAt: string;
  updatedAt: string;
  level: number;
  exp: number;
  hp: number;
  dpr: number;
  dpb: number;
  cPow: number;
  tPow: number;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
  activeArmorId: string | null;
}

export { PlayerPartner };
export type { PlayerPartnerData, PartnerCombatStats };
