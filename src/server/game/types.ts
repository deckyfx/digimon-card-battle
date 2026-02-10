import type { masterCards } from "@db/schema";

/**
 * InBattleCard extends MasterCard with a unique identifier
 *
 * Since decks can contain multiple copies of the same card (up to 4),
 * we need a uniqueId to track each individual card instance during battle.
 *
 * uniqueId format: `${cardNumber}_${playerKey}_${index}`
 * Example: "001_p1_0", "001_p1_1", "042_p2_3"
 *
 * This allows us to:
 * - Track which specific card is in hand, deck, active, dp, or trash
 * - Handle duplicate cards in the same zone correctly
 * - Reference specific cards in WebSocket messages
 */

/**
 * Card type derived from Drizzle schema
 * Extends database masterCards with computed properties
 */
type MasterCard = typeof masterCards.$inferSelect;

export interface Card extends MasterCard {
  readonly isDigimon: boolean;
  readonly isOption: boolean;
}

// ============================================================================
// CARD OWNER ENUMS
// ============================================================================

/**
 * Card ownership - which player owns the card
 *
 * @property Me - Current player (you)
 * @property Opponent - Opposing player
 */
export const CardOwner = {
  Me: "me",
  Opponent: "opponent",
} as const;

/**
 * Type representing valid card owners
 */
export type CardOwner = (typeof CardOwner)[keyof typeof CardOwner];

/**
 * Array of valid CardOwner values for validation
 */
export const CardOwnerValues = Object.values(CardOwner) as readonly CardOwner[];

// ============================================================================
// CARD POSITION ENUMS
// ============================================================================

/**
 * Card positions - where the card currently is in battle
 *
 * @property Deck - Card is in deck
 * @property Trash - Card is in trash
 * @property Hand0 - Card is in hand slot 0
 * @property Hand1 - Card is in hand slot 1
 * @property Hand2 - Card is in hand slot 2
 * @property Hand3 - Card is in hand slot 3
 * @property Active0 - Card is in active slot 0
 * @property Active1 - Card is in active slot 1
 * @property Active2 - Card is in active slot 2
 * @property Dp0 - Card is in DP slot 0
 * @property Dp1 - Card is in DP slot 1
 * @property Dp2 - Card is in DP slot 2
 * @property Dp3 - Card is in DP slot 3
 * @property Dp4 - Card is in DP slot 4
 * @property Dp5 - Card is in DP slot 5
 * @property Dp6 - Card is in DP slot 6
 * @property Dp7 - Card is in DP slot 7
 * @property Support - Card is in support slot
 */
export const CardPosition = {
  Deck: "deck",
  Trash: "trash",
  Hand0: "hand-0",
  Hand1: "hand-1",
  Hand2: "hand-2",
  Hand3: "hand-3",
  Active0: "active-0",
  Active1: "active-1",
  Active2: "active-2",
  Dp0: "dp-0",
  Dp1: "dp-1",
  Dp2: "dp-2",
  Dp3: "dp-3",
  Dp4: "dp-4",
  Dp5: "dp-5",
  Dp6: "dp-6",
  Dp7: "dp-7",
  Support: "support",
} as const;

/**
 * Type representing valid card positions
 */
export type CardPosition = (typeof CardPosition)[keyof typeof CardPosition];

/**
 * Array of valid CardPosition values for validation
 */
export const CardPositionValues = Object.values(CardPosition) as readonly CardPosition[];

// ============================================================================
// CARD POSITION HELPER FUNCTIONS
// ============================================================================

/**
 * Hand position array for definitive checking
 */
const HAND_POSITIONS: readonly CardPosition[] = [
  CardPosition.Hand0,
  CardPosition.Hand1,
  CardPosition.Hand2,
  CardPosition.Hand3,
] as const;

/**
 * Active position array for definitive checking
 */
const ACTIVE_POSITIONS: readonly CardPosition[] = [
  CardPosition.Active0,
  CardPosition.Active1,
  CardPosition.Active2,
] as const;

/**
 * DP position array for definitive checking
 */
const DP_POSITIONS: readonly CardPosition[] = [
  CardPosition.Dp0,
  CardPosition.Dp1,
  CardPosition.Dp2,
  CardPosition.Dp3,
  CardPosition.Dp4,
  CardPosition.Dp5,
  CardPosition.Dp6,
  CardPosition.Dp7,
] as const;

/**
 * Check if position is in hand (hand-0 through hand-3)
 * @param position - Card position to check
 * @returns True if position is a hand slot
 */
export function isInHand(position: CardPosition): boolean {
  return HAND_POSITIONS.includes(position);
}

/**
 * Check if position is in active zone (active-0 through active-2)
 * @param position - Card position to check
 * @returns True if position is an active slot
 */
export function isInActive(position: CardPosition): boolean {
  return ACTIVE_POSITIONS.includes(position);
}

/**
 * Check if position is in DP zone (dp-0 through dp-7)
 * @param position - Card position to check
 * @returns True if position is a DP slot
 */
export function isInDP(position: CardPosition): boolean {
  return DP_POSITIONS.includes(position);
}

/**
 * Convert hand slot index to CardPosition (0-indexed)
 * @param index - Hand slot index (0-3)
 * @returns CardPosition for hand slot
 * @throws Error if index is out of range
 */
export function getHandPosition(index: number): CardPosition {
  if (index < 0 || index > 3) {
    throw new Error(`Invalid hand index: ${index}. Must be 0-3.`);
  }
  return HAND_POSITIONS[index]!;
}

/**
 * Convert active slot index to CardPosition (0-indexed)
 * @param index - Active slot index (0-2)
 * @returns CardPosition for active slot
 * @throws Error if index is out of range
 */
export function getActivePosition(index: number): CardPosition {
  if (index < 0 || index > 2) {
    throw new Error(`Invalid active index: ${index}. Must be 0-2.`);
  }
  return ACTIVE_POSITIONS[index]!;
}

/**
 * Convert DP slot index to CardPosition (0-indexed)
 * @param index - DP slot index (0-7)
 * @returns CardPosition for DP slot
 * @throws Error if index is out of range
 */
export function getDPPosition(index: number): CardPosition {
  if (index < 0 || index > 7) {
    throw new Error(`Invalid DP index: ${index}. Must be 0-7.`);
  }
  return DP_POSITIONS[index]!;
}

// ============================================================================
// CARD DISPLAY STATE ENUMS
// ============================================================================

/**
 * Card display states - visual representation on game board
 *
 * @property Normal - Card displayed normally (face-up, full size)
 * @property Stocked - Card displayed as stacked/overlapped
 * @property Pilled - Card displayed as piled/compressed
 */
export const CardDisplayState = {
  Normal: "normal",
  Stocked: "stocked",
  Pilled: "pilled",
} as const;

/**
 * Type representing valid card display states
 */
export type CardDisplayState = (typeof CardDisplayState)[keyof typeof CardDisplayState];

/**
 * Array of valid CardDisplayState values for validation
 */
export const CardDisplayStateValues = Object.values(CardDisplayState) as readonly CardDisplayState[];

// ============================================================================
// ATTACK TYPE ENUMS
// ============================================================================

/**
 * Attack types - battle actions
 *
 * @property CIRCLE - Circle attack (◯)
 * @property TRIANGLE - Triangle attack (△)
 * @property CROSS - Cross attack (✕)
 */
export const AttackType = {
  CIRCLE: "CIRCLE",
  TRIANGLE: "TRIANGLE",
  CROSS: "CROSS",
} as const;

/**
 * Type representing valid attack types
 */
export type AttackType = (typeof AttackType)[keyof typeof AttackType];

/**
 * Array of valid AttackType values for validation
 */
export const AttackTypeValues = Object.values(AttackType) as readonly AttackType[];

// ============================================================================
// TURN SELECTION ENUMS
// ============================================================================

/**
 * Turn selection options - labels shown to player
 *
 * @property OptionA - Option A (randomly assigned first or second)
 * @property OptionB - Option B (randomly assigned first or second)
 */
export const TurnSelectionOption = {
  OptionA: "Option A",
  OptionB: "Option B",
} as const;

/**
 * Type representing valid turn selection options
 */
export type TurnSelectionOption = (typeof TurnSelectionOption)[keyof typeof TurnSelectionOption];

/**
 * Array of valid TurnSelectionOption values for validation
 */
export const TurnSelectionOptionValues = Object.values(TurnSelectionOption) as readonly TurnSelectionOption[];

/**
 * Turn order - which turn player goes on
 *
 * @property First - Goes first
 * @property Second - Goes second
 */
export const TurnOrder = {
  First: "first",
  Second: "second",
} as const;

/**
 * Type representing valid turn order
 */
export type TurnOrder = (typeof TurnOrder)[keyof typeof TurnOrder];

/**
 * Array of valid TurnOrder values for validation
 */
export const TurnOrderValues = Object.values(TurnOrder) as readonly TurnOrder[];

/**
 * InBattleCard interface
 * Extends Card with battle-specific properties
 * Used by both client and server to track card state during battle
 */
export interface InBattleCardInterface extends Card {
  uniqueId: string; // Unique instance identifier
  position: CardPosition; // Current position in battle
  owner: CardOwner; // Who owns this card
}