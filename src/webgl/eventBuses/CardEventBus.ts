import type { CardDisplayState } from "../objects/Card";
import type { Card as CardData } from "../loaders/cardData";

/**
 * Card event types that can be emitted
 */
export type CardEvents = {
  // System events (Phaser → React)
  "system:cardDataLoaded": { count: number }; // Emitted when card data is loaded in PreloaderScene

  // Card data
  "card:setCardData": CardData; // Set all card properties from CardData object

  // HP display
  "card:setDisplayHP": boolean; // Toggle HP display
  "card:setHP": number; // Set HP value

  // Card transition (unified move/flip/state change)
  "card:transition": {
    targetPosition?: { x: number; y: number };
    targetState?: CardDisplayState;
    targetFaceUp?: boolean;
    duration?: number;
  };

  // Card effects
  "card:toggleHighlight": void;
  "card:setBadge": { type: "ok" | "half" | "quarter" | null; duration?: number };
  "card:toggleReflection": void;
  "card:brightEffect": {
    particleCount?: number;
    spawnRadius?: number;
    particleDuration?: number;
    growEffect?: number;
    flashDuration?: number;
    direction?: "inward" | "outward";
    movement?: "linear" | "spiraled";
    text?: string;
  };
};

/**
 * Singleton CardEventBus for communication between React and Phaser
 *
 * Usage:
 * - React side: CardEventBus.emit("card:setId", "005")
 * - Phaser side: CardEventBus.on("card:setId", (id) => { ... })
 */
class CardEventBusClass {
  private listeners: Map<keyof CardEvents, Set<Function>> = new Map();

  /**
   * Subscribe to an event
   */
  public on<K extends keyof CardEvents>(
    event: K,
    callback: (data: CardEvents[K]) => void
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
    console.log(`[CardEventBus] Listener added for "${event}"`);
  }

  /**
   * Unsubscribe from an event
   */
  public off<K extends keyof CardEvents>(
    event: K,
    callback: (data: CardEvents[K]) => void
  ): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      console.log(`[CardEventBus] Listener removed for "${event}"`);
    }
  }

  /**
   * Emit an event to all listeners
   */
  public emit<K extends keyof CardEvents>(event: K, data: CardEvents[K]): void {
    console.log(`[CardEventBus] Emitting "${event}" with data:`, data);
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => callback(data));
    } else {
      console.warn(`[CardEventBus] No listeners for "${event}"`);
    }
  }

  /**
   * Clear all listeners (useful for cleanup)
   */
  public clear(): void {
    this.listeners.clear();
    console.log("[CardEventBus] All listeners cleared");
  }
}

// Export singleton instance
export const CardEventBus = new CardEventBusClass();
