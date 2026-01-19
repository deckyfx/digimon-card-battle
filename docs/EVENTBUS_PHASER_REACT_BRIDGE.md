# EventBus: Phaser ↔ React Bridge

## Overview

The **EventBus** provides bidirectional communication between Phaser (game engine) and React (UI framework).

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    EventBus (Singleton)                      │
│  - Type-safe event system                                    │
│  - React ↔ Phaser communication                             │
│  - No prop drilling needed                                   │
└─────────────────────────────────────────────────────────────┘
         ↑                                     ↓
   ┌─────────────┐                   ┌─────────────────┐
   │  Phaser     │                   │  React          │
   │  (Game)     │←──── Events ─────→│  (UI)           │
   └─────────────┘                   └─────────────────┘
```

## Use Case: Card Data Loading

### Problem
- **Phaser** loads card data in PreloaderScene
- **React** debug panel needs card data to populate dropdown
- Need to notify React when data is ready

### Solution: EventBus Bridge

#### Step 1: Add Event Type

```typescript
// EventBus.ts
export type GameEvents = {
  // System events (Phaser → React)
  "system:cardDataLoaded": { count: number };

  // Other events...
};
```

#### Step 2: Emit from Phaser

```typescript
// PreloaderScene.ts
import { EventBus } from "../EventBus";

async loadCardData() {
  await cardData.load();

  // Notify React that cards are ready
  EventBus.emit("system:cardDataLoaded", { count: cardData.count });
}
```

#### Step 3: Listen in React

```typescript
// BattleBoardDebugPanel.tsx
import { EventBus } from "../EventBus";

useEffect(() => {
  const handleCardDataLoaded = (data: { count: number }) => {
    console.log(`Card data loaded: ${data.count} cards`);

    // Populate dropdown
    const cards = cardData.getAllCards();
    setAvailableCards(cards);
  };

  // Subscribe
  EventBus.on("system:cardDataLoaded", handleCardDataLoaded);

  // Cleanup
  return () => {
    EventBus.off("system:cardDataLoaded", handleCardDataLoaded);
  };
}, []);
```

## Event Flow Diagram

```
User opens app
     ↓
React renders (debug panel shows "Loading cards...")
     ↓
Phaser starts → PreloaderScene
     ↓
PreloaderScene.loadCardData()
     ↓
cardData.load() from API
     ↓
EventBus.emit("system:cardDataLoaded", { count: 301 })
     ↓
React receives event
     ↓
Debug panel populates dropdown with 301 cards
     ↓
User can now select cards
```

## Benefits

✅ **No Prop Drilling**: Events work across React and Phaser boundaries
✅ **Type Safe**: TypeScript ensures correct event data types
✅ **Decoupled**: React and Phaser don't need direct references
✅ **Clean**: Automatic cleanup with `useEffect` return
✅ **Flexible**: Easy to add more system events

## Common Event Patterns

### Pattern 1: Phaser → React (System Events)

```typescript
// Phaser notifies React about game state
EventBus.emit("system:cardDataLoaded", { count: 301 });
EventBus.emit("system:assetsLoaded", { total: 150 });
EventBus.emit("system:battleStarted", { player1: "Alice", player2: "Bob" });
```

### Pattern 2: React → Phaser (User Actions)

```typescript
// React sends user actions to Phaser
EventBus.emit("card:setId", "042");
EventBus.emit("card:flip", undefined);
EventBus.emit("card:move", { x: 100, y: 200, rotation: 0, size: 1 });
```

### Pattern 3: Bidirectional (State Sync)

```typescript
// React updates board state
EventBus.emit("board:setPlayerHand", { index: 0, cardId: "042" });

// Phaser could emit back
EventBus.emit("board:handUpdated", { index: 0, success: true });
```

## Implementation Details

### EventBus Class

```typescript
class EventBusClass {
  private listeners: Map<keyof GameEvents, Set<Function>>;

  on<K extends keyof GameEvents>(
    event: K,
    callback: (data: GameEvents[K]) => void
  ): void;

  off<K extends keyof GameEvents>(
    event: K,
    callback: (data: GameEvents[K]) => void
  ): void;

  emit<K extends keyof GameEvents>(
    event: K,
    data: GameEvents[K]
  ): void;
}
```

### React Hook Pattern

```typescript
// Custom hook for EventBus subscriptions
function useEventBus<K extends keyof GameEvents>(
  event: K,
  handler: (data: GameEvents[K]) => void
) {
  useEffect(() => {
    EventBus.on(event, handler);
    return () => EventBus.off(event, handler);
  }, [event, handler]);
}

// Usage
useEventBus("system:cardDataLoaded", (data) => {
  console.log(`Loaded ${data.count} cards`);
});
```

## Best Practices

### ✅ DO
- Use type-safe event names from `GameEvents`
- Clean up listeners in `useEffect` return
- Emit events with descriptive data payloads
- Log events for debugging (already built-in)
- Group related events by prefix (e.g., `system:`, `card:`, `board:`)

### ❌ DON'T
- Emit events in render functions (use `useEffect`)
- Forget to clean up listeners
- Use generic event names like `"update"` or `"change"`
- Send entire objects when IDs suffice
- Create circular event loops

## Event Naming Conventions

```typescript
"system:*"  → System/infrastructure events (loading, errors)
"card:*"    → Card-related events (move, flip, properties)
"board:*"   → Board state events (player actions, zone updates)
"ui:*"      → UI state events (modal open/close, notifications)
"audio:*"   → Audio events (play music, sound effects)
```

## Debugging Events

All events are logged automatically:

```
[EventBus] Emitting "system:cardDataLoaded" with data: { count: 301 }
[EventBus] Listener added for "system:cardDataLoaded"
[EventBus] Listener removed for "system:cardDataLoaded"
```

## Future System Events

Ready to add:

```typescript
export type GameEvents = {
  // System events
  "system:cardDataLoaded": { count: number }; // ✅ Implemented
  "system:assetsLoaded": { totalAssets: number }; // Ready
  "system:error": { message: string; code: string }; // Ready

  // Battle events
  "battle:started": { player1: string; player2: string }; // Ready
  "battle:turnChanged": { currentPlayer: string }; // Ready
  "battle:ended": { winner: string; reason: string }; // Ready

  // Audio events
  "audio:playMusic": { track: string; loop: boolean }; // Ready
  "audio:playSFX": { sound: string }; // Ready

  // ... existing events
};
```

## Summary

The **EventBus** provides a clean, type-safe bridge between Phaser and React:

- **Phaser** emits `"system:cardDataLoaded"` when data is ready
- **React** listens and updates UI components
- **No direct coupling** between game engine and UI framework
- **Type-safe** event payloads catch errors at compile time
- **Easy to extend** with new events as needed

Perfect for our card battle game architecture! 🎮
