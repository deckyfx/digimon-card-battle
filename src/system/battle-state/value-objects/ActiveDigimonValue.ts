/**
 * ActiveDigimonValue - Immutable value object for active Digimon state
 *
 * Represents the complete state of an active Digimon including:
 * - Base stats (with penalties applied)
 * - Current stats (with battle effects)
 * - Battle flags (countering, reviving, absorbing, etc.)
 * - Effect information
 */
import type { IActiveDigimonValue } from "../interfaces";
import type { Specialty } from "../../types";
import type { masterCards } from "../../../db/schema";

type CardData = typeof masterCards.$inferSelect;
type PenaltyFn = (value: number, level: string) => number;
type GetPenaltyFn = (level: string) => "half" | "quatre" | null;

/**
 * Immutable active Digimon value object
 */
export class ActiveDigimonValue implements IActiveDigimonValue {
  readonly name: string;
  readonly level: string;
  readonly cardId: string | null; // Card no (string)
  readonly hp: number;
  readonly cPower: number;
  readonly cAttack: string | null;
  readonly tPower: number;
  readonly tAttack: string | null;
  readonly xPower: number;
  readonly xAttack: string | null;
  readonly xEffect: string | null;
  readonly xEffectScript: string;
  readonly xEffectSpeed: number;
  readonly xEffectIsJamming: boolean;
  readonly xEffectChangesAttack: boolean;
  readonly attack: null | "c" | "t" | "x";
  readonly specialty: Specialty | null;
  readonly penalty: null | "half" | "quatre";
  // Base stats snapshot (with penalties, before battle effects)
  readonly baseCPower: number;
  readonly baseTPower: number;
  readonly baseXPower: number;
  readonly baseHp: number;
  readonly baseSpecialty: Specialty | null;
  // Battle flags
  readonly countering: ("c" | "t" | "x")[];
  readonly reviving: number; // 0 = no revival, >0 = HP to revive to
  readonly firstAttack: boolean;
  readonly crashing: boolean;
  readonly absorbing: boolean;
  readonly jamming: boolean; // Voids opponent's support effect

  private constructor(data: IActiveDigimonValue) {
    this.name = data.name;
    this.level = data.level;
    this.cardId = data.cardId;
    this.hp = data.hp;
    this.cPower = data.cPower;
    this.cAttack = data.cAttack;
    this.tPower = data.tPower;
    this.tAttack = data.tAttack;
    this.xPower = data.xPower;
    this.xAttack = data.xAttack;
    this.xEffect = data.xEffect;
    this.xEffectScript = data.xEffectScript;
    this.xEffectSpeed = data.xEffectSpeed;
    this.xEffectIsJamming = data.xEffectIsJamming;
    this.xEffectChangesAttack = data.xEffectChangesAttack;
    this.attack = data.attack;
    this.specialty = data.specialty;
    this.penalty = data.penalty;
    this.baseCPower = data.baseCPower;
    this.baseTPower = data.baseTPower;
    this.baseXPower = data.baseXPower;
    this.baseHp = data.baseHp;
    this.baseSpecialty = data.baseSpecialty;
    this.countering = data.countering;
    this.reviving = data.reviving;
    this.firstAttack = data.firstAttack;
    this.crashing = data.crashing;
    this.absorbing = data.absorbing;
    this.jamming = data.jamming;
  }

  /**
   * Create empty active Digimon (no active Digimon)
   */
  static empty(): ActiveDigimonValue {
    return new ActiveDigimonValue({
      name: "",
      level: "",
      cardId: null,
      hp: 0,
      cPower: 0,
      cAttack: null,
      tPower: 0,
      tAttack: null,
      xPower: 0,
      xAttack: null,
      xEffect: null,
      xEffectScript: "",
      xEffectSpeed: 0,
      xEffectIsJamming: false,
      xEffectChangesAttack: false,
      attack: null,
      specialty: null,
      penalty: null,
      baseCPower: 0,
      baseTPower: 0,
      baseXPower: 0,
      baseHp: 0,
      baseSpecialty: null,
      countering: [],
      reviving: 0,
      firstAttack: false,
      crashing: false,
      absorbing: false,
      jamming: false,
    });
  }

  /**
   * Create ActiveDigimonValue from database card data
   * Applies penalty modifiers based on card level
   *
   * @param card - Card data from database
   * @param penaltyFn - Function to apply penalty modifier to stats
   * @param getPenaltyFn - Function to get penalty type based on level
   */
  static fromCardData(
    card: CardData,
    penaltyFn: PenaltyFn,
    getPenaltyFn: GetPenaltyFn
  ): ActiveDigimonValue {
    const cardLevel = card.level || "R";
    const penalty = getPenaltyFn(cardLevel);

    // Apply penalties to stats
    const hp = penaltyFn(card.hp, cardLevel);
    const cPower = penaltyFn(card.cPow, cardLevel);
    const tPower = penaltyFn(card.tPow, cardLevel);
    const xPower = penaltyFn(card.xPow, cardLevel);

    return new ActiveDigimonValue({
      name: card.name,
      level: cardLevel,
      cardId: card.number, // Card no (string)
      hp,
      cPower,
      cAttack: card.cAttack,
      tPower,
      tAttack: card.tAttack,
      xPower,
      xAttack: card.xAttack,
      xEffect: card.xEffect,
      xEffectScript: card.xEffectScript || "",
      xEffectSpeed: card.xEffectSpeed || 0,
      xEffectIsJamming: !!card.xEffectIsJamming,
      xEffectChangesAttack: !!card.xEffectChangesAttack,
      attack: null, // No attack selected yet
      specialty: card.specialty as Specialty,
      penalty,
      // Base stats are same as current stats initially
      baseCPower: cPower,
      baseTPower: tPower,
      baseXPower: xPower,
      baseHp: hp,
      baseSpecialty: card.specialty as Specialty,
      // Battle flags start as false/empty
      countering: [],
      reviving: 0,
      firstAttack: false,
      crashing: false,
      absorbing: false,
      jamming: false,
    });
  }

  /**
   * Create new instance with updated stats
   * Used for applying battle effects
   */
  withStats(stats: {
    hp?: number;
    cPower?: number;
    tPower?: number;
    xPower?: number;
    specialty?: Specialty | null;
  }): ActiveDigimonValue {
    return new ActiveDigimonValue({
      ...this,
      hp: stats.hp ?? this.hp,
      cPower: stats.cPower ?? this.cPower,
      tPower: stats.tPower ?? this.tPower,
      xPower: stats.xPower ?? this.xPower,
      specialty: stats.specialty !== undefined ? stats.specialty : this.specialty,
    });
  }

  /**
   * Create new instance with all battle flags reset
   * Used at end of battle phase
   */
  withResetFlags(): ActiveDigimonValue {
    return new ActiveDigimonValue({
      ...this,
      countering: [],
      reviving: 0,
      firstAttack: false,
      crashing: false,
      absorbing: false,
      jamming: false,
      attack: null,
    });
  }

  /**
   * Create new instance with base stats snapshot from current stats
   * Used to preserve "clean" stats before battle effects
   */
  withBaseStatsSnapshot(): ActiveDigimonValue {
    return new ActiveDigimonValue({
      ...this,
      baseCPower: this.cPower,
      baseTPower: this.tPower,
      baseXPower: this.xPower,
      baseHp: this.hp,
      baseSpecialty: this.specialty,
    });
  }

  /**
   * Create new instance with updated battle flags
   */
  withFlags(flags: {
    countering?: ("c" | "t" | "x")[];
    reviving?: number;
    firstAttack?: boolean;
    crashing?: boolean;
    absorbing?: boolean;
    jamming?: boolean;
    attack?: null | "c" | "t" | "x";
  }): ActiveDigimonValue {
    return new ActiveDigimonValue({
      ...this,
      countering: flags.countering ?? this.countering,
      reviving: flags.reviving ?? this.reviving,
      firstAttack: flags.firstAttack ?? this.firstAttack,
      crashing: flags.crashing ?? this.crashing,
      absorbing: flags.absorbing ?? this.absorbing,
      jamming: flags.jamming ?? this.jamming,
      attack: flags.attack !== undefined ? flags.attack : this.attack,
    });
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON(): IActiveDigimonValue {
    return {
      name: this.name,
      level: this.level,
      cardId: this.cardId,
      hp: this.hp,
      cPower: this.cPower,
      cAttack: this.cAttack,
      tPower: this.tPower,
      tAttack: this.tAttack,
      xPower: this.xPower,
      xAttack: this.xAttack,
      xEffect: this.xEffect,
      xEffectScript: this.xEffectScript,
      xEffectSpeed: this.xEffectSpeed,
      xEffectIsJamming: this.xEffectIsJamming,
      xEffectChangesAttack: this.xEffectChangesAttack,
      attack: this.attack,
      specialty: this.specialty,
      penalty: this.penalty,
      baseCPower: this.baseCPower,
      baseTPower: this.baseTPower,
      baseXPower: this.baseXPower,
      baseHp: this.baseHp,
      baseSpecialty: this.baseSpecialty,
      countering: this.countering,
      reviving: this.reviving,
      firstAttack: this.firstAttack,
      crashing: this.crashing,
      absorbing: this.absorbing,
      jamming: this.jamming,
    };
  }

  /**
   * Convert to packed format for MessagePack
   */
  toPacked() {
    return {
      an: this.name,
      al: this.level,
      aid: this.cardId,
      ahp: this.hp,
      acp: this.cPower,
      aca: this.cAttack,
      atp: this.tPower,
      ata: this.tAttack,
      axp: this.xPower,
      axa: this.xAttack,
      axe: this.xEffect,
      axes: this.xEffectScript,
      axespd: this.xEffectSpeed,
      axej: this.xEffectIsJamming,
      axeca: this.xEffectChangesAttack,
      aa: this.attack,
      as: this.specialty,
      ap: this.penalty,
      abcp: this.baseCPower,
      abtp: this.baseTPower,
      abxp: this.baseXPower,
      abhp: this.baseHp,
      abs: this.baseSpecialty,
      acnt: this.countering,
      arv: this.reviving,
      afa: this.firstAttack,
      acr: this.crashing,
      aab: this.absorbing,
      ajm: this.jamming,
    };
  }
}
