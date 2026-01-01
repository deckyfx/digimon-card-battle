/**
 * BattleStateServer - Server-side battle state management with helper methods
 *
 * Provides DRY-eliminating helper methods for common battle state operations:
 * - setActiveCard: Replace 20-line active card assignment blocks
 * - setSupportCard: Replace 6-line support card assignment blocks
 * - syncHandCards: Replace 20-line hand card serialization loops
 * - syncCardIds: Replace 4-line card ID assignments
 * - resetBattleFlags: Replace 6-line battle flag resets
 * - snapshotBaseStats: Replace 5-line base stat snapshots
 */
import type {
  IPlayerBattleState,
  IPlayerStatePackedFormat,
  IHandCardValue,
} from "./interfaces";
import { ActiveDigimonValue } from "./value-objects/ActiveDigimonValue";
import { SupportCardValue } from "./value-objects/SupportCardValue";
import { HandCardValue } from "./value-objects/HandCardValue";
import type { masterCards } from "../../db/schema";

type CardData = typeof masterCards.$inferSelect;

/**
 * Server-side player battle state with helper methods
 */
export class PlayerBattleStateServer implements IPlayerBattleState {
  // Basic player info
  name: string;
  deckName: string;
  phase: string | null;
  winCount: number;

  // === PUBLIC card collections (server-side only, NOT sent to client) ===
  public hand: Map<number, CardData>;
  public deck: CardData[];
  public active: CardData[];
  public support: CardData | null;
  public armors: Map<string, CardData>;
  public dp: CardData[];
  public trash: CardData[];

  // === Display state (sent to client) ===
  // Active Digimon value object
  activeDigimon: ActiveDigimonValue;

  // Support card value object
  supportCard: SupportCardValue;

  // Hand cards (display data for rendering)
  handCards: Record<number, IHandCardValue>;

  // === Counts and metadata (sent to client) ===
  dpTotal: number;
  dpCount: number;
  deckCount: number;
  trashCount: number;

  // === Card IDs for image rendering (sent to client) ===
  dpTopCardId: string | null;
  trashTopCardId: string | null;

  // Turn state
  isTurn: boolean;
  isIdle: boolean;

  constructor(
    playerName: string,
    deckName: string
  ) {
    this.name = playerName;
    this.deckName = deckName;
    this.phase = null;
    this.winCount = 0;

    // Initialize card collections
    this.hand = new Map();
    this.deck = [];
    this.active = [];
    this.support = null;
    this.armors = new Map();
    this.dp = [];
    this.trash = [];

    // Initialize display state
    this.activeDigimon = ActiveDigimonValue.empty();
    this.supportCard = SupportCardValue.empty();
    this.handCards = {};

    // Initialize counts
    this.dpTotal = 0;
    this.dpCount = 0;
    this.deckCount = 0;
    this.trashCount = 0;

    // Initialize card IDs
    this.dpTopCardId = null;
    this.trashTopCardId = null;

    // Initialize turn state
    this.isTurn = false;
    this.isIdle = false;
  }

  // ==================== Static Utility Methods ====================

  /**
   * Round value to base 10 (minimum 10)
   * Used for penalty calculations in the 10-base point system
   */
  static roundToBase10(value: number): number {
    const rounded = Math.floor(value / 10) * 10;
    return Math.max(10, rounded);
  }

  /**
   * Apply penalty modifier based on card level
   * - C (Champion): Half stats
   * - U (Ultimate): Quarter stats
   * - Other levels: No penalty
   */
  static applyPenaltyModifier(value: number, level: string): number {
    if (level === "C") return PlayerBattleStateServer.roundToBase10(value / 2);
    else if (level === "U") return PlayerBattleStateServer.roundToBase10(value / 4);
    return value;
  }

  /**
   * Get penalty type based on card level
   */
  static getPenaltyType(level: string): "half" | "quatre" | null {
    if (level === "C") return "half";
    if (level === "U") return "quatre";
    return null;
  }

  // ==================== Instance Methods ====================

  /**
   * Set active Digimon card with penalty modifiers
   * Replaces 20-line active card assignment blocks
   *
   * @param card - Card to set as active
   * @param customPenaltyFn - Optional custom penalty function (for digivolution with original level)
   * @param customPenaltyTypeFn - Optional custom penalty type function (for digivolution)
   */
  setActiveCard(
    card: CardData,
    customPenaltyFn?: (value: number, level: string) => number,
    customPenaltyTypeFn?: (level: string) => "half" | "quatre" | null
  ): void {
    const penaltyFn = customPenaltyFn || PlayerBattleStateServer.applyPenaltyModifier;
    const penaltyTypeFn = customPenaltyTypeFn || PlayerBattleStateServer.getPenaltyType;

    this.activeDigimon = ActiveDigimonValue.fromCardData(card, penaltyFn, penaltyTypeFn);
  }

  /**
   * Set support card
   * Replaces 6-line support card assignment blocks
   *
   * @param card - Card to set as support
   * @param isAllOrNothing - Whether this is an "all or nothing" card (no support effect)
   */
  setSupportCard(card: CardData, hidden: boolean = false): void {
    if (hidden) {
      // Card picked but not yet revealed - send cardId: null to client
      this.supportCard = SupportCardValue.hiddenSupport(card);
    } else {
      // Card revealed - send full card data to client
      this.supportCard = SupportCardValue.fromCardData(card);
    }
  }

  /**
   * Sync hand cards from hand collection to display state
   * Replaces 20-line hand card serialization loops
   */
  syncHandCards(): void {
    this.handCards = {};
    for (const [slot, card] of this.hand.entries()) {
      const handCard = HandCardValue.fromCardData(card);
      // Store as plain object
      this.handCards[slot] = {
        id: handCard.id,
        name: handCard.name,
        level: handCard.level,
        type: handCard.type,
        specialty: handCard.specialty,
        hp: handCard.hp,
        cPow: handCard.cPow,
        tPow: handCard.tPow,
        xPow: handCard.xPow,
        xEffect: handCard.xEffect,
        support: handCard.support,
        dpb: handCard.dpb,
        dpr: handCard.dpr,
      };
    }
  }

  /**
   * Sync card IDs from card collections
   * Replaces 4-line card ID assignments
   */
  syncCardIds(): void {
    // DP top card ID
    this.dpTopCardId = this.dp[this.dp.length - 1]?.number || null;

    // Trash top card ID
    this.trashTopCardId = this.trash[this.trash.length - 1]?.number || null;
  }

  /**
   * Reset all battle flags
   * Replaces 6-line battle flag reset blocks
   */
  resetBattleFlags(): void {
    this.activeDigimon = this.activeDigimon.withResetFlags();
    this.supportCard = this.supportCard.withVoided(false);
  }

  /**
   * Take snapshot of base stats from current stats
   * Replaces 5-line base stat snapshot blocks
   */
  snapshotBaseStats(): void {
    this.activeDigimon = this.activeDigimon.withBaseStatsSnapshot();
  }

  /**
   * Reset active Digimon stats to base values
   * Used when battle effects expire or need to be cleared
   */
  resetToBaseStats(): void {
    if (this.active.length > 0) {
      this.activeDigimon = this.activeDigimon.withStats({
        hp: this.activeDigimon.baseHp,
        cPower: this.activeDigimon.baseCPower,
        tPower: this.activeDigimon.baseTPower,
        xPower: this.activeDigimon.baseXPower,
        specialty: this.activeDigimon.baseSpecialty,
      });
    }
  }

  /**
   * Update active stats
   * Used for applying battle effects
   */
  updateActiveStats(stats: {
    hp?: number;
    cPower?: number;
    tPower?: number;
    xPower?: number;
    specialty?: string | null;
  }): void {
    this.activeDigimon = this.activeDigimon.withStats(stats as any);
  }

  /**
   * Update active battle flags
   */
  updateActiveFlags(flags: {
    countering?: ("c" | "t" | "x")[];
    reviving?: number;
    firstAttack?: boolean;
    crashing?: boolean;
    absorbing?: boolean;
    jamming?: boolean;
    attack?: null | "c" | "t" | "x";
  }): void {
    this.activeDigimon = this.activeDigimon.withFlags(flags);
  }

  /**
   * Void support effect
   */
  voidSupport(): void {
    this.supportCard = this.supportCard.withVoided(true);
  }

  /**
   * Convert to MessagePack-optimized packed format
   * Uses shorter property names to reduce bandwidth by 30-50%
   */
  toPackedFormat(): IPlayerStatePackedFormat {
    const activePacked = this.activeDigimon.toPacked();
    const supportPacked = this.supportCard.toPacked();

    // Convert hand cards to packed format
    const handCardsPacked: Record<number, any> = {};

    // Safety check: ensure handCards is defined
    if (this.handCards && typeof this.handCards === 'object') {
      for (const [slot, card] of Object.entries(this.handCards)) {
        handCardsPacked[Number(slot)] = {
          i: card.id,
          n: card.name,
          l: card.level,
          t: card.type,
          ...(card.specialty && { s: card.specialty }),
          ...(card.hp !== undefined && { h: card.hp }),
          ...(card.cPow !== undefined && { c: card.cPow }),
          ...(card.tPow !== undefined && { tp: card.tPow }),
          ...(card.xPow !== undefined && { x: card.xPow }),
          ...(card.xEffect && { xe: card.xEffect }),
          ...(card.support && { su: card.support }),
          ...(card.dpb !== undefined && { db: card.dpb }),
          ...(card.dpr !== undefined && { dr: card.dpr }),
        };
      }
    }

    return {
      n: this.name,
      dn: this.deckName,
      ph: this.phase,
      wc: this.winCount,
      // Active Digimon
      ...activePacked,
      // Support card
      ...supportPacked,
      // DP state
      dpt: this.dpTotal,
      dpc: this.dpCount,
      dpid: this.dpTopCardId,
      // Deck state
      dc: this.deckCount,
      // Trash state
      tc: this.trashCount,
      tid: this.trashTopCardId,
      // Turn state
      it: this.isTurn,
      ii: this.isIdle,
      // Hand cards
      hc: handCardsPacked,
    };
  }

  /**
   * Convert to plain JSON format (for backwards compatibility)
   */
  toJSON(): IPlayerBattleState {
    return {
      name: this.name,
      deckName: this.deckName,
      phase: this.phase,
      winCount: this.winCount,
      activeDigimon: this.activeDigimon.toJSON(),
      supportCard: this.supportCard.toJSON(),
      dpTotal: this.dpTotal,
      dpCount: this.dpCount,
      dpTopCardId: this.dpTopCardId,
      deckCount: this.deckCount,
      trashCount: this.trashCount,
      trashTopCardId: this.trashTopCardId,
      isTurn: this.isTurn,
      isIdle: this.isIdle,
      handCards: this.handCards,
    };
  }
}
