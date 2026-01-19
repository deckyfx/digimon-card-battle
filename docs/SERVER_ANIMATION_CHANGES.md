# Server-Side Animation Changes Required

## Overview
All `move-card` commands now require a 7th parameter: `cardId`

This makes UI signals self-contained - no need for client to look up card data from battle state.

## New Format

**Old Format:**
```
ui|{cmdId}|move-card|{player}|{from}|{to}
```

**New Format:**
```
ui|{cmdId}|move-card|{player}|{from}|{to}|{cardId}
```

**Parameters:**
- `cmdId` - Unique command ID (from `generateCommandId()`)
- `player` - "p1" or "p2"
- `from` - Source zone (e.g., "deck", "hand-1", "active", "trash")
- `to` - Destination zone (e.g., "hand-2", "active", "support", "trash")
- `cardId` - Card number (e.g., "ST1-01") OR empty string for face-down

## Examples

```typescript
// Draw Agumon from deck to hand slot 1 (face-up)
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|p1|deck|hand-1|ST1-01`
);

// Draw unknown card from deck to hand slot 2 (face-down)
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|p1|deck|hand-2|`
);

// Play Gabumon from hand slot 3 to active (face-up)
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|p2|hand-3|active|ST1-07`
);

// Discard card from hand slot 1 to trash (face-up)
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|p1|hand-1|trash|ST1-01`
);

// Move card from active to trash (face-up, server knows what was active)
const activeCardId = this.state.p1.activeDigimon.cardId || "";
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|p1|active|trash|${activeCardId}`
);
```

## Implementation Guide

### Where to Add cardId

All `broadcastCommand` calls with `move-card` in **BattleServer.ts**:

1. **Drawing Cards** (lines ~310-315):
```typescript
// BEFORE:
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${player}|deck|hand-${slot}`
);

// AFTER:
const card = playerState.deck[0]; // Peek at card before shifting
const cardId = card?.cardNo || ""; // Get card number or empty for face-down
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${player}|deck|hand-${slot}|${cardId}`
);
```

2. **Playing Cards** (lines ~750-790):
```typescript
// BEFORE:
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${turn}|hand-${selectedSlot}|active`
);

// AFTER:
const card = playerState.hand.get(selectedSlot);
const cardId = card?.cardNo || "";
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${turn}|hand-${selectedSlot}|active|${cardId}`
);
```

3. **Discarding Cards** (lines ~335-340):
```typescript
// BEFORE:
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${player}|hand-${slot}|trash`
);

// AFTER:
const card = playerState.hand.get(slot);
const cardId = card?.cardNo || "";
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${player}|hand-${slot}|trash|${cardId}`
);
```

4. **Support Cards** (if applicable):
```typescript
// AFTER:
const supportCardId = playerState.supportCard.cardId || "";
this.broadcastCommand(
  `ui|${this.generateCommandId()}|move-card|${player}|hand-${slot}|support|${supportCardId}`
);
```

### Search Pattern

Find all instances:
```bash
grep -n "move-card" src/system/BattleServer.ts
```

Each line needs the `|{cardId}` parameter added.

### Face-Down vs Face-Up

**Face-Up** (send actual cardId):
- Drawing to own hand (player sees their cards)
- Playing from hand to active
- Moving from active to trash
- Any move where the card identity is known/visible

**Face-Down** (send empty string):
- Drawing opponent's card (opponent shouldn't see what they drew)
- Any card that should display as card back

**Server knows best** - it has all game state and knows whether cards should be face-up or face-down for each player.

### Benefits

✅ **Self-Contained Signals** - Each move command has all data it needs
✅ **No State Dependency** - Animation doesn't need battle state lookup
✅ **Simpler Client** - No complex queue lookahead or state merging
✅ **Predictable** - Linear signal processing, no race conditions
✅ **Server Authority** - Server controls what cards are visible to whom
✅ **Better Performance** - Less React state lookups during animations

## Checklist

- [ ] Add `|{cardId}` to all `move-card` commands
- [ ] Test: Cards animate with correct images
- [ ] Test: Face-down cards show card back
- [ ] Test: No console errors about missing card data
- [ ] Test: Animations are smooth and sequential
- [ ] Send `cue|{cmdId}|battle-start` at battle begin (line ~2600)

## New Cue Command (Battle Start)

Also add this at line ~2600 in `begin()` method:

```typescript
async begin() {
  console.log(`[BattleServer ${this.id}] Battle starting!`);

  // ... existing code ...

  // Emit battle begin event
  this.emit("battleBegin", {
    battleId: this.id,
  });

  // ✨ ADD THIS: Trigger battle start countdown (3-2-1)
  this.broadcastCommand(
    `cue|${this.generateCommandId()}|battle-start`
  );

  // Step 1. Choose randomly who will start 1st attack
  this.switchTurn(); // Randomly select first player

  // ... rest of method ...
}
```

This triggers the 3-2-1 countdown animation before battle begins.
