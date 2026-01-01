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
type PenaltyFn = (value: number, level: string) => number;
type GetPenaltyFn = (level: string) => "half" | "quatre" | null;
type RoundToBase10Fn = (value: number) => number;

/**
 * Server-side player battle state with helper methods
 */
export class PlayerBattleStateServer implements IPlayerBattleState {
  // Basic player info
  name: string;
  deckName: string;
  phase: string | null;
  winCount: number;

  // Active Digimon state
  active: ActiveDigimonValue;

  // Support card state
  support: SupportCardValue;

  // DP state
  dpTotal: number;
  dpCount: number;
  dpTopCardId: string | null;

  // Deck state
  deckCount: number;

  // Trash state
  trashCount: number;
  trashTopCardId: string | null;

  // Turn state
  isTurn: boolean;
  isIdle: boolean;

  // Hand cards
  handCards: Record<number, IHandCardValue>;

  // Reference to source card collections (for syncing)
  private handSource: Map<number, CardData>;
  private activeSource: CardData[];
  private supportSource: CardData | null;
  private dpSource: CardData[];
  private trashSource: CardData[];

  constructor(
    playerName: string,
    deckName: string,
    handSource: Map<number, CardData>,
    activeSource: CardData[],
    supportSource: CardData | null,
    dpSource: CardData[],
    trashSource: CardData[]
  ) {
    this.name = playerName;
    this.deckName = deckName;
    this.phase = null;
    this.winCount = 0;

    this.active = ActiveDigimonValue.empty();
    this.support = SupportCardValue.empty();

    this.dpTotal = 0;
    this.dpCount = 0;
    this.dpTopCardId = null;

    this.deckCount = 0;

    this.trashCount = 0;
    this.trashTopCardId = null;

    this.isTurn = false;
    this.isIdle = false;

    this.handCards = {};

    // Store references to source card collections
    this.handSource = handSource;
    this.activeSource = activeSource;
    this.supportSource = supportSource;
    this.dpSource = dpSource;
    this.trashSource = trashSource;
  }

  /**
   * Set active Digimon card with penalty modifiers
   * Replaces 20-line active card assignment blocks
   *
   * @param card - Card to set as active
   * @param penaltyFn - Function to apply penalty modifier to stats
   * @param getPenaltyFn - Function to get penalty type based on level
   */
  setActiveCard(
    card: CardData,
    penaltyFn: PenaltyFn,
    getPenaltyFn: GetPenaltyFn
  ): void {
    this.active = ActiveDigimonValue.fromCardData(card, penaltyFn, getPenaltyFn);
  }

  /**
   * Set support card
   * Replaces 6-line support card assignment blocks
   *
   * @param card - Card to set as support
   * @param isAllOrNothing - Whether this is an "all or nothing" card (no support effect)
   */
  setSupportCard(card: CardData, isAllOrNothing: boolean = false): void {
    if (isAllOrNothing) {
      this.support = SupportCardValue.allOrNothing(card);
    } else {
      this.support = SupportCardValue.fromCardData(card);
    }
  }

  /**
   * Sync hand cards from source to value state
   * Replaces 20-line hand card serialization loops
   */
  syncHandCards(): void {
    this.handCards = {};
    for (const [slot, card] of this.handSource.entries()) {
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
   * Sync card IDs from source collections
   * Replaces 4-line card ID assignments
   *
   * Note: Active and support card IDs are already set when setActiveCard/setSupportCard are called.
   * This method only syncs DP and trash card IDs.
   */
  syncCardIds(): void {
    // DP top card ID
    this.dpTopCardId = this.dpSource[this.dpSource.length - 1]?.number || null;

    // Trash top card ID
    this.trashTopCardId =
      this.trashSource[this.trashSource.length - 1]?.number || null;
  }

  /**
   * Reset all battle flags
   * Replaces 6-line battle flag reset blocks
   */
  resetBattleFlags(): void {
    this.active = this.active.withResetFlags();
    this.support = this.support.withVoided(false);
  }

  /**
   * Take snapshot of base stats from current stats
   * Replaces 5-line base stat snapshot blocks
   */
  snapshotBaseStats(): void {
    this.active = this.active.withBaseStatsSnapshot();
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
    this.active = this.active.withStats(stats as any);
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
    this.active = this.active.withFlags(flags);
  }

  /**
   * Void support effect
   */
  voidSupport(): void {
    this.support = this.support.withVoided(true);
  }

  /**
   * Convert to MessagePack-optimized packed format
   * Uses shorter property names to reduce bandwidth by 30-50%
   */
  toPackedFormat(): IPlayerStatePackedFormat {
    const activePacked = this.active.toPacked();
    const supportPacked = this.support.toPacked();

    // Convert hand cards to packed format
    const handCardsPacked: Record<number, any> = {};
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
      active: this.active.toJSON(),
      support: this.support.toJSON(),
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
