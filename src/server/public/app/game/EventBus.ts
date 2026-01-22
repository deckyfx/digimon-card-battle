/**
 * EventBus
 * Central event system for communication between Phaser (game) and React (UI)
 *
 * Usage:
 * - Phaser side: EventBus.emit('event-name', data)
 * - React side: EventBus.on('event-name', handler)
 *
 * This allows decoupled communication between game logic and UI
 */

type EventHandler<T = any> = (data: T) => void;

/**
 * EventBus events type definition
 * Add new event types here for type safety
 */
export interface EventBusEvents {
  // Battle events (Phaser → React)
  'battle:opponent-left': { message: string };
  'battle:error': { message: string };
  'battle:ended': { roomId: string; reason: string };

  // Navigation events (Phaser → React)
  'navigate:lobby': void;
  'navigate:home': void;

  // UI events (React → Phaser)
  'ui:ready': void;
  'ui:settings-changed': { volume: number; quality: string };

  // Notification events (bidirectional)
  'notification:show': { message: string; type: 'success' | 'error' | 'info' };
}

class EventBusClass {
  private listeners: Map<string, Set<EventHandler>> = new Map();

  /**
   * Subscribe to an event
   * Returns unsubscribe function for cleanup
   *
   * @param event - Event name
   * @param handler - Event handler function
   * @returns Unsubscribe function
   */
  on<K extends keyof EventBusEvents>(
    event: K,
    handler: EventHandler<EventBusEvents[K]>
  ): () => void {
    if (!this.listeners.has(event as string)) {
      this.listeners.set(event as string, new Set());
    }

    this.listeners.get(event as string)!.add(handler);

    // Return unsubscribe function
    return () => {
      this.off(event, handler);
    };
  }

  /**
   * Unsubscribe from an event
   *
   * @param event - Event name
   * @param handler - Event handler function
   */
  off<K extends keyof EventBusEvents>(
    event: K,
    handler: EventHandler<EventBusEvents[K]>
  ): void {
    const handlers = this.listeners.get(event as string);
    if (handlers) {
      handlers.delete(handler);
      // Clean up empty sets
      if (handlers.size === 0) {
        this.listeners.delete(event as string);
      }
    }
  }

  /**
   * Emit an event to all subscribers
   *
   * @param event - Event name
   * @param data - Event data
   */
  emit<K extends keyof EventBusEvents>(event: K, data: EventBusEvents[K]): void {
    const handlers = this.listeners.get(event as string);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(data);
        } catch (error) {
          console.error(`EventBus: Error in handler for event "${String(event)}":`, error);
        }
      });
    }

    // Log event for debugging (can be removed in production)
    console.log(`📡 EventBus: ${String(event)}`, data);
  }

  /**
   * Subscribe to an event once (auto-unsubscribe after first call)
   *
   * @param event - Event name
   * @param handler - Event handler function
   * @returns Unsubscribe function
   */
  once<K extends keyof EventBusEvents>(
    event: K,
    handler: EventHandler<EventBusEvents[K]>
  ): () => void {
    const wrappedHandler = (data: EventBusEvents[K]) => {
      handler(data);
      this.off(event, wrappedHandler as any);
    };

    return this.on(event, wrappedHandler as any);
  }

  /**
   * Remove all listeners for a specific event or all events
   *
   * @param event - Optional event name. If not provided, clears all listeners
   */
  clear(event?: keyof EventBusEvents): void {
    if (event) {
      this.listeners.delete(event as string);
    } else {
      this.listeners.clear();
    }
  }

  /**
   * Get count of listeners for an event
   *
   * @param event - Event name
   * @returns Number of listeners
   */
  listenerCount(event: keyof EventBusEvents): number {
    return this.listeners.get(event as string)?.size ?? 0;
  }

  /**
   * Check if an event has any listeners
   *
   * @param event - Event name
   * @returns True if event has listeners
   */
  hasListeners(event: keyof EventBusEvents): boolean {
    return this.listenerCount(event) > 0;
  }
}

// Export singleton instance
export const EventBus = new EventBusClass();
