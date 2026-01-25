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

/**
 * Card ownership type
 */
export type CardOwner = "me" | "opponent";

/**
 * Card position type - where the card currently is
 */
export type CardPosition =
  | "deck"
  | "trash"
  | "hand-0"
  | "hand-1"
  | "hand-2"
  | "hand-3"
  | "active-0"
  | "active-1"
  | "active-2"
  | "dp-0"
  | "dp-1"
  | "dp-2"
  | "dp-3"
  | "dp-4"
  | "dp-5"
  | "dp-6"
  | "dp-7"
  | "support";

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