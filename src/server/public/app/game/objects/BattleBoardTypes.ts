import type { Card as CardData } from "../loaders/cardData";
import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";
import type { Card } from "./Card";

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
    deck: (CardData & { uniqueId: string })[]; // Full card data with uniqueId
    partners: PlayerPartnerWithDetails[];
    isTurn: boolean;
    socketId: string | null;
  };
  opponent: {
    id: string;
    name: string;
    deckName: string;
    deck: (CardData & { uniqueId: string })[]; // Full card data with uniqueId
    partners: PlayerPartnerWithDetails[];
    isTurn: boolean;
    socketId: string | null;
  };
}

/**
 * Card ownership type
 */
export type CardOwner = "player" | "opponent";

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
 * Client-side card data with ownership and position info
 */
export interface ClientCard {
  unique_id: string; // Unique identifier for this card instance (e.g., "player-0", "opponent-15")
  cardData: CardData;
  owner: CardOwner;
  position: CardPosition;
  cardObject?: Card; // Reference to the Phaser Card object when rendered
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
  | "select_active_digimon";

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
