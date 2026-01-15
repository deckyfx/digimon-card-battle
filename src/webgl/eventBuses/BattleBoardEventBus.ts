import { type Card as CardData } from "../loaders/cardData";
import { type CardPosition } from "../objects/BattleBoard";

/**
 * BattleBoard Event types for communication between React and Phaser
 */
export type BattleBoardEvents = {
  // Info area events (6 text zones)
  "board:setInfoTop": string;
  "board:setInfoBottom": string;
  "board:setOpponentInfo1": string;
  "board:setOpponentInfo2": string;
  "board:setPlayerInfo1": string;
  "board:setPlayerInfo2": string;

  // Turn events
  "board:setPlayerTurn": boolean;
  "board:setOpponentTurn": boolean;
  "board:switchTurn": "player" | "opponent"; // NEW: Turn indicator switch event

  // Player info events
  "board:setPlayerName": string;
  "board:setPlayerDeckName": string;
  "board:setOpponentName": string;
  "board:setOpponentDeckName": string;

  // NEW: Deck array events (populate with CardData)
  "board:setPlayerDeck": CardData[];
  "board:setOpponentDeck": CardData[];

  // Win count events
  "board:setPlayerWinCount": number;
  "board:setOpponentWinCount": number;

  // Support visibility events
  "board:setPlayerSupport": boolean;
  "board:setOpponentSupport": boolean;

  // Debug zone visibility event
  "board:setZonesVisible": boolean;

  // Draw card events (debug/game logic)
  "board:drawPlayerCard": void;
  "board:drawOpponentCard": void;
  "board:drawPlayerCardToHand": CardPosition; // Draw to specific hand position
  "board:drawOpponentCardToHand": CardPosition; // Draw to specific hand position

  // Trash card events (debug/game logic)
  "board:trashPlayerCard": CardPosition;
  "board:trashOpponentCard": CardPosition;

  // Move to DP events (debug/game logic)
  "board:moveToDPPlayerCard": CardPosition;
  "board:moveToDPOpponentCard": CardPosition;

  // Move DP to trash events (debug/game logic)
  "board:moveDPToTrashPlayer": void;
  "board:moveDPToTrashOpponent": void;

  // Move trash to deck events (debug/game logic)
  "board:moveTrashToDeckPlayer": void;
  "board:moveTrashToDeckOpponent": void;

  // Move deck to trash events (debug/game logic)
  "board:moveDeckToTrashPlayer": void;
  "board:moveDeckToTrashOpponent": void;

  // Move DP to hand events (cycle on click)
  "board:moveDPToHandPlayer": void;
  "board:moveDPToHandOpponent": void;

  // Move hand to support events
  "board:moveHandToSupportPlayer": CardPosition;
  "board:moveHandToSupportOpponent": CardPosition;

  // Move deck to support events
  "board:moveDeckToSupportPlayer": void;
  "board:moveDeckToSupportOpponent": void;

  // Move support to trash events
  "board:moveSupportToTrashPlayer": void;
  "board:moveSupportToTrashOpponent": void;

  // Move support to hand events (cycle on click)
  "board:moveSupportToHandPlayer": void;
  "board:moveSupportToHandOpponent": void;

  // Move support to deck events
  "board:moveSupportToDeckPlayer": void;
  "board:moveSupportToDeckOpponent": void;

  // Flip support card events
  "board:flipSupportPlayer": void;
  "board:flipSupportOpponent": void;

  // Move hand to active events
  "board:moveHandToActivePlayer": CardPosition;
  "board:moveHandToActiveOpponent": CardPosition;

  // Move active to trash events
  "board:moveActiveToTrashPlayer": void;
  "board:moveActiveToTrashOpponent": void;

  // Set attack power events (for testing, values can change during game)
  "board:setPlayerAttackC": number;
  "board:setPlayerAttackT": number;
  "board:setPlayerAttackX": number;
  "board:setOpponentAttackC": number;
  "board:setOpponentAttackT": number;
  "board:setOpponentAttackX": number;

  // Set HP events (for testing, updates top active card HP)
  "board:setPlayerActiveHP": number;
  "board:setOpponentActiveHP": number;

  // Card hover events (CardInfo display integration)
  "card:hovered": { unique_id: string };
  "card:unhovered": {};

  // Card creation/destruction events (Phaser side)
  "board:createCard": {
    cardId: string;
    zone: "hand" | "active" | "dp" | "trash" | "deck";
    player: "player" | "opponent";
    position?: { x: number; y: number };
  };
  "board:destroyCard": { cardId: string };
  "board:moveCard": {
    cardId: string;
    fromZone: string;
    toZone: string;
    duration?: number;
  };
};

/**
 * Singleton BattleBoardEventBus for communication between React and Phaser
 *
 * Usage:
 * - React side: BattleBoardEventBus.emit("board:setInfo1", "Player's Turn")
 * - Phaser side: BattleBoardEventBus.on("board:setInfo1", (info) => { ... })
 */
class BattleBoardEventBusClass {
  private listeners: Map<keyof BattleBoardEvents, Set<Function>> = new Map();

  /**
   * Subscribe to an event
   */
  public on<K extends keyof BattleBoardEvents>(
    event: K,
    callback: (data: BattleBoardEvents[K]) => void
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
    console.log(`[BattleBoardEventBus] Listener added for "${event}"`);
  }

  /**
   * Unsubscribe from an event
   */
  public off<K extends keyof BattleBoardEvents>(
    event: K,
    callback: (data: BattleBoardEvents[K]) => void
  ): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      console.log(`[BattleBoardEventBus] Listener removed for "${event}"`);
    }
  }

  /**
   * Emit an event to all listeners
   */
  public emit<K extends keyof BattleBoardEvents>(
    event: K,
    data: BattleBoardEvents[K]
  ): void {
    console.log(`[BattleBoardEventBus] Emitting "${event}" with data:`, data);
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => callback(data));
    } else {
      console.warn(`[BattleBoardEventBus] No listeners for "${event}"`);
    }
  }

  /**
   * Clear all listeners (useful for cleanup)
   */
  public clear(): void {
    this.listeners.clear();
    console.log("[BattleBoardEventBus] All listeners cleared");
  }
}

// Export singleton instance
export const BattleBoardEventBus = new BattleBoardEventBusClass();
