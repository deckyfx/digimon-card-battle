import type { CardType, CardRank, CardIcon, CardDisplayState } from "./objects/Card";

/**
 * Event types that can be emitted
 */
export type GameEvents = {
  // System events (Phaser → React)
  "system:cardDataLoaded": { count: number }; // Emitted when card data is loaded in PreloaderScene

  // Card properties
  "card:setId": string;
  "card:setType": CardType; // Determines frame border asset
  "card:setRank": CardRank; // Determines rank badge icon (left)
  "card:setIcon": CardIcon; // Determines modifier icon (right)
  "card:setRankIconVisible": boolean; // Show/hide rank icon
  "card:setIconVisible": boolean; // Show/hide modifier icon

  // Card movement and actions
  "card:move": { x: number; y: number; rotation: number; size: number; duration?: number };
  "card:flip": void;
  "card:setDisplayState": { state: CardDisplayState; animate?: boolean; duration?: number };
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
 * Singleton EventBus for communication between React and Phaser
 *
 * Usage:
 * - React side: EventBus.emit("card:setId", "005")
 * - Phaser side: EventBus.on("card:setId", (id) => { ... })
 */
class EventBusClass {
  private listeners: Map<keyof GameEvents, Set<Function>> = new Map();

  /**
   * Subscribe to an event
   */
  public on<K extends keyof GameEvents>(
    event: K,
    callback: (data: GameEvents[K]) => void
  ): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
    console.log(`[EventBus] Listener added for "${event}"`);
  }

  /**
   * Unsubscribe from an event
   */
  public off<K extends keyof GameEvents>(
    event: K,
    callback: (data: GameEvents[K]) => void
  ): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      console.log(`[EventBus] Listener removed for "${event}"`);
    }
  }

  /**
   * Emit an event to all listeners
   */
  public emit<K extends keyof GameEvents>(event: K, data: GameEvents[K]): void {
    console.log(`[EventBus] Emitting "${event}" with data:`, data);
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => callback(data));
    } else {
      console.warn(`[EventBus] No listeners for "${event}"`);
    }
  }

  /**
   * Clear all listeners (useful for cleanup)
   */
  public clear(): void {
    this.listeners.clear();
    console.log("[EventBus] All listeners cleared");
  }
}

// Export singleton instance
export const EventBus = new EventBusClass();
