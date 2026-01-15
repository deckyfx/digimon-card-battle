import type { Card } from "../loaders/cardData";

/**
 * SelectAttack Event types for communication between React and Phaser
 */
export type SelectAttackEvents = {
  // Debug zone visibility event
  "selectAttack:setZonesVisible": boolean;

  // Opponent panel visibility
  "selectAttack:setOpponentVisible": boolean;

  // Player panel visibility
  "selectAttack:setPlayerVisible": boolean;

  // Set card data event for opponent
  "selectAttack:setOpponentCardData": Card;

  // Set card data event for player
  "selectAttack:setPlayerCardData": Card;

  // Set current HP for opponent
  "selectAttack:setOpponentHP": number;

  // Set current HP for player
  "selectAttack:setPlayerHP": number;

  // Set turn indicator for opponent
  "selectAttack:setOpponentTurn": "1st" | "2nd";

  // Set turn indicator for player
  "selectAttack:setPlayerTurn": "1st" | "2nd";

  // Clear turn indicators
  "selectAttack:clearOpponentTurn": void;
  "selectAttack:clearPlayerTurn": void;

  // Attack selection events (emitted when attack clicked)
  "selectAttack:opponentAttackSelected": "circle" | "triangle" | "cross";
  "selectAttack:playerAttackSelected": "circle" | "triangle" | "cross";

  // Unlock attack selection
  "selectAttack:unlockOpponentAttack": void;
  "selectAttack:unlockPlayerAttack": void;

  // Clear card data events
  "selectAttack:clearOpponentCardData": void;
  "selectAttack:clearPlayerCardData": void;
};

/**
 * Singleton SelectAttackEventBus for communication between React and Phaser
 *
 * Usage:
 * - React side: SelectAttackEventBus.emit("selectAttack:setZonesVisible", true)
 * - Phaser side: SelectAttackEventBus.on("selectAttack:setZonesVisible", (visible) => { ... })
 */
class SelectAttackEventBusClass {
  private listeners: Map<keyof SelectAttackEvents, Set<Function>> = new Map();

  /**
   * Subscribe to an event
   */
  public on<K extends keyof SelectAttackEvents>(
    event: K,
    callback: (data: SelectAttackEvents[K]) => void
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
    console.log(`[SelectAttackEventBus] Listener added for "${event}"`);
  }

  /**
   * Unsubscribe from an event
   */
  public off<K extends keyof SelectAttackEvents>(
    event: K,
    callback: (data: SelectAttackEvents[K]) => void
  ): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      console.log(`[SelectAttackEventBus] Listener removed for "${event}"`);
    }
  }

  /**
   * Emit an event to all listeners
   */
  public emit<K extends keyof SelectAttackEvents>(
    event: K,
    data: SelectAttackEvents[K]
  ): void {
    console.log(`[SelectAttackEventBus] Emitting "${event}" with data:`, data);
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => callback(data));
    } else {
      console.warn(`[SelectAttackEventBus] No listeners for "${event}"`);
    }
  }

  /**
   * Clear all listeners (useful for cleanup)
   */
  public clear(): void {
    this.listeners.clear();
    console.log("[SelectAttackEventBus] All listeners cleared");
  }
}

// Export singleton instance
export const SelectAttackEventBus = new SelectAttackEventBusClass();
