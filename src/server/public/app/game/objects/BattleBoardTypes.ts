import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";
import type { PlayerCards } from "@game/PlayerCards";

/**
 * Game data structure from API (relative perspective)
 * API returns deck as card IDs, needs to be transformed to full CardData
 */
export interface GameDataFromAPI {
  roomId: string;
  me: {
    id: string;
    name: string;
    deckName: string;
    deck: string[]; // Card IDs from API
    partners: PlayerPartnerWithDetails[];
    isTurn: boolean;
    socketId: string | null;
  };
  opponent: {
    id: string;
    name: string;
    deckName: string;
    deck: string[]; // Card IDs from API
    partners: PlayerPartnerWithDetails[];
    isTurn: boolean;
    socketId: string | null;
  };
}

/**
 * Transformed game data with full card data (used internally by BattleBoard)
 * Decks include uniqueId from server for tracking individual card instances
 */
export interface GameData {
  roomId: string;
  me: {
    id: string;
    name: string;
    deckName: string;
    cards: PlayerCards;
    partners: PlayerPartnerWithDetails[];
    isTurn: boolean;
    socketId: string | null;
  };
  opponent: {
    id: string;
    name: string;
    deckName: string;
    cards: PlayerCards;
    partners: PlayerPartnerWithDetails[];
    isTurn: boolean;
    socketId: string | null;
  };
}

/**
 * CardInfo position type for zones
 */
export type CardInfoPosition = "top" | "bottom" | "none";

/**
 * Animation event types for the animation queue
 */
export type AnimationEventType =
  | "card_drawn"
  | "card_played"
  | "card_attacked"
  | "card_damaged"
  | "card_destroyed"
  | "card_discarded"
  | "mulligan_prompt"
  | "select_active_digimon"
  | "dp_card_placed"
  | "turn_switch_notification"
  | "card_moved";

/**
 * Animation event for queue system
 */
export interface AnimationEvent {
  type: AnimationEventType;
  data: any; // Event-specific data
}

/**
 * Card drawn animation data
 */
export interface CardDrawnData {
  playerId: string;
  cardUniqueId: string;
  handSlot: number;
}

/**
 * Card discarded animation data
 */
export interface CardDiscardedData {
  playerId: string;
  cardUniqueId: string;
  handSlot: number;
}

/**
 * Mulligan prompt data
 */
export interface MulliganPromptData {
  question: string;
  buttons: string[];
}

/**
 * Select active digimon data
 */
export interface SelectActiveDigimonData {
  selectableHandSlots: number[];
}

/**
 * Turn switch notification data
 */
export interface TurnSwitchNotificationData {
  opponentName: string;
  reason: string;
  receivingTurn: boolean;
}
