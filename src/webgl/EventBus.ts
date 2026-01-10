import type { CardType, CardSpecialty } from "./objects/Card";

/**
 * Event types that can be emitted
 */
export type GameEvents = {
  // Card properties
  "card:setId": string;
  "card:setType": CardType;
  "card:setSpecialty": CardSpecialty; // Still needed for game logic
  "card:setSpecialtyIcon": string; // Icon path for display
  "card:setBorderColor": number; // Hex color value (e.g., 0xdd3333)
  "card:setTypeIconVisible": boolean; // Show/hide type icon
  "card:setSpecialtyIconVisible": boolean; // Show/hide specialty icon

  // Card movement and actions
  "card:move": { x: number; y: number; rotation: number; size: number; duration?: number };
  "card:flip": void;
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
