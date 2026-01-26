import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";
import type { PlayerCards } from "@game/PlayerCards";
import type {
  CardDrawnMessage,
  CardDiscardedMessage,
  MulliganPromptMessage,
  SelectActiveDigimonMessage,
  TurnSwitchNotificationMessage,
  DPCardPlacedMessage,
  CardMovedMessage,
} from "@plugins/websocketBattle";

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
 * Specific animation event types with properly typed data
 * Uses WebSocket message types for type safety
 */
type CardDrawnEvent = {
  type: "card_drawn";
  data: CardDrawnMessage;
};

type CardPlayedEvent = {
  type: "card_played";
  data: CardPlayedData;
};

type CardAttackedEvent = {
  type: "card_attacked";
  data: CardAttackedData;
};

type CardDamagedEvent = {
  type: "card_damaged";
  data: CardDamagedData;
};

type CardDestroyedEvent = {
  type: "card_destroyed";
  data: CardDestroyedData;
};

type CardDiscardedEvent = {
  type: "card_discarded";
  data: CardDiscardedMessage;
};

type MulliganPromptEvent = {
  type: "mulligan_prompt";
  data: MulliganPromptMessage;
};

type SelectActiveDigimonEvent = {
  type: "select_active_digimon";
  data: SelectActiveDigimonMessage;
};

type DPCardPlacedEvent = {
  type: "dp_card_placed";
  data: DPCardPlacedMessage;
};

type TurnSwitchNotificationEvent = {
  type: "turn_switch_notification";
  data: TurnSwitchNotificationMessage;
};

type CardMovedEvent = {
  type: "card_moved";
  data: CardMovedMessage;
};

/**
 * Animation event for queue system (discriminated union)
 * Use Extract to get type-safe event data based on event type
 *
 * Example usage:
 * ```typescript
 * type CardDrawnEvent = Extract<AnimationEvent, { type: "card_drawn" }>;
 * const event: CardDrawnEvent = { type: "card_drawn", data: { playerId: "1", cardUniqueId: "abc", handSlot: 0 } };
 * ```
 */
export type AnimationEvent =
  | CardDrawnEvent
  | CardPlayedEvent
  | CardAttackedEvent
  | CardDamagedEvent
  | CardDestroyedEvent
  | CardDiscardedEvent
  | MulliganPromptEvent
  | SelectActiveDigimonEvent
  | DPCardPlacedEvent
  | TurnSwitchNotificationEvent
  | CardMovedEvent;

/**
 * Select active digimon data
 */
export interface SelectActiveDigimonData {
  selectableHandSlots: number[];
}

/**
 * Card played animation data (placeholder for future implementation)
 */
export interface CardPlayedData {
  playerId: string;
  cardUniqueId: string;
}

/**
 * Card attacked animation data (placeholder for future implementation)
 */
export interface CardAttackedData {
  attackerId: string;
  targetId: string;
}

/**
 * Card damaged animation data (placeholder for future implementation)
 */
export interface CardDamagedData {
  cardUniqueId: string;
  damage: number;
}

/**
 * Card destroyed animation data (placeholder for future implementation)
 */
export interface CardDestroyedData {
  cardUniqueId: string;
}
