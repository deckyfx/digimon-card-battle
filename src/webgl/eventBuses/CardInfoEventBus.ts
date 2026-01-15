import type { Card } from "../loaders/cardData";

/**
 * CardInfo Event types for communication between React and Phaser
 */
export type CardInfoEvents = {
  // Debug zone visibility event
  "cardInfo:setZonesVisible": boolean;

  // Display mode event (hidden, top, bottom)
  "cardInfo:setDisplayMode": "hidden" | "top" | "bottom";

  // Set card data event
  "cardInfo:setCardData": Card;

  // Clear card data event
  "cardInfo:clearCardData": void;
};

/**
 * Singleton CardInfoEventBus for communication between React and Phaser
 *
 * Usage:
 * - React side: CardInfoEventBus.emit("cardInfo:setZonesVisible", true)
 * - Phaser side: CardInfoEventBus.on("cardInfo:setZonesVisible", (visible) => { ... })
 */
class CardInfoEventBusClass {
  private listeners: Map<keyof CardInfoEvents, Set<Function>> = new Map();

  /**
   * Subscribe to an event
   */
  public on<K extends keyof CardInfoEvents>(
    event: K,
    callback: (data: CardInfoEvents[K]) => void
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
    console.log(`[CardInfoEventBus] Listener added for "${event}"`);
  }

  /**
   * Unsubscribe from an event
   */
  public off<K extends keyof CardInfoEvents>(
    event: K,
    callback: (data: CardInfoEvents[K]) => void
  ): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      console.log(`[CardInfoEventBus] Listener removed for "${event}"`);
    }
  }

  /**
   * Emit an event to all listeners
   */
  public emit<K extends keyof CardInfoEvents>(
    event: K,
    data: CardInfoEvents[K]
  ): void {
    console.log(`[CardInfoEventBus] Emitting "${event}" with data:`, data);
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => callback(data));
    } else {
      console.warn(`[CardInfoEventBus] No listeners for "${event}"`);
    }
  }

  /**
   * Clear all listeners (useful for cleanup)
   */
  public clear(): void {
    this.listeners.clear();
    console.log("[CardInfoEventBus] All listeners cleared");
  }
}

// Export singleton instance
export const CardInfoEventBus = new CardInfoEventBusClass();
