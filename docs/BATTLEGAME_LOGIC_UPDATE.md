# BattleGame Auto-Loss Logic Update

Fixed the auto-loss condition to match the correct game rules.

## Changes Made

### File: `src/server/game/BattleGame.ts`

#### Old Logic (INCORRECT):
```typescript
// Player loses if they can't draw and have no Digimon
if (!drewAtLeastOne && !this.hasAnyDigimon(turn)) {
  this.declareWinner(idle, turn, "Opponent has no Digimon to fight with!");
  return;
}
```

**Problem:** Player would lose immediately if they couldn't draw a card, even if they had an active Digimon in play.

#### New Logic (CORRECT):
```typescript
// Player loses if: can't draw + no active digimon + no digimon in hand
const hasActiveDigimon = gameState.active.length > 0;
const hasDigimon = this.hasDigimonInHand(turn);

if (!drewAtLeastOne && !hasActiveDigimon && !hasDigimon) {
  console.log(
    `💀 ${turnPlayerData.displayName} cannot draw, has no active Digimon, and no Digimon in hand - AUTO LOSS`,
  );
  this.declareWinner(idle, turn, "Opponent has no Digimon to fight with!");
  return;
}
```

**Fix:** Player only loses if ALL three conditions are met:
1. ✅ Cannot draw a card (deck is empty)
2. ✅ Has no active Digimon in play
3. ✅ Has no Digimon cards in hand

This means a player can still continue playing if they:
- Have an active Digimon (can keep battling with it)
- OR have a Digimon card in hand (can set it as active)

### Code Cleanup

**Removed unused method:**
- `hasAnyDigimon()` - No longer needed since we check active and hand separately

**Optimized checks:**
- Reused `hasDigimon` variable for both auto-loss check and forced redraw check
- Avoided duplicate calls to `hasDigimonInHand()`

## Testing Scenarios

### Scenario 1: Player can continue
- Deck: Empty (cannot draw)
- Active: 1 Digimon card
- Hand: No Digimon
- **Result:** Player continues (can keep fighting with active Digimon) ✓

### Scenario 2: Player can continue
- Deck: Empty (cannot draw)
- Active: None
- Hand: 1 Digimon card
- **Result:** Player continues (can set Digimon as active) ✓

### Scenario 3: Player loses
- Deck: Empty (cannot draw)
- Active: None
- Hand: Only Option cards (no Digimon)
- **Result:** Player loses (no way to set active Digimon) ✓

### Scenario 4: Player can continue
- Deck: Has cards (can draw)
- Active: None
- Hand: Empty
- **Result:** Player continues (will draw cards) ✓

## Implementation Details

**Location:** `BattleGame.phaseDrawing()` method (lines 718-729)

**Called during:** Drawing Phase (Phase 1) after player attempts to draw cards

**Win condition triggered:**
```typescript
this.declareWinner(idle, turn, "Opponent has no Digimon to fight with!");
```

Where:
- `idle` = winning player (opponent who is waiting)
- `turn` = losing player (current turn player who failed all conditions)

## Additional Update: Forced Mulligan Logic

### Change: Smart Mulligan Button Options

Previously, if a player had no Digimon in hand, the game would automatically force a redraw without showing a prompt. This was confusing for players.

**New behavior:** Show mulligan prompt with context-appropriate button options:

#### Case 1: Forced Redraw (Only "Redraw" button)
**Conditions:**
- No active Digimon in play
- No Digimon cards in hand
- Still has cards in deck

**Mulligan Prompt:**
- Question: "You must have a Digimon to play. Redraw your hand?"
- Buttons: ["Redraw"] (only one option)

**Why:** Player MUST redraw because they cannot set an active Digimon without a Digimon card.

#### Case 2: Normal Mulligan ("Redraw" and "Keep" buttons)
**Conditions:**
- Has at least one Digimon card in hand

**Mulligan Prompt:**
- Question: "Are you content with your hand?"
- Buttons: ["Redraw", "Keep"]

**Why:** Player has a Digimon, so they can choose to keep or redraw.

#### Case 3: Edge Case - Has Active Digimon
**Conditions:**
- Has active Digimon in play
- No Digimon cards in hand

**Mulligan Prompt:**
- Question: "Are you content with your hand?"
- Buttons: ["Redraw", "Keep"]

**Why:** Player can continue playing with their active Digimon.

### Code Changes

**Location:** `BattleGame.phaseDrawing()` method (lines 724-774)

**Logic Flow:**
```typescript
if (!hasDigimon && !hasActiveDigimon && gameState.deck.length > 0) {
  // Forced redraw - only "Redraw" button
  mulliganButtons = ["Redraw"];
} else if (hasDigimon) {
  // Normal mulligan - both buttons
  mulliganButtons = ["Redraw", "Keep"];
}
```

**Client Compatibility:**
- Client converts button text: "Redraw" -> "redraw", "Keep" -> "keep"
- Works seamlessly with single or multiple buttons
- BattleBoard shows appropriate dialog based on button array

## TypeScript Compliance

✅ All changes are type-safe
✅ No compilation errors
✅ Proper code documentation maintained
