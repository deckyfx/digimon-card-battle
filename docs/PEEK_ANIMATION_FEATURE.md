# Peek Slide Animation Feature

Fancy slide-in animations for battle info text boxes.

## Changes Made

### 1. BattleBoardTextBox (`src/server/public/app/game/objects/BattleBoardTextBox.ts`)

**New Interface Property:**
- `peekDirection?: "top" | "bottom" | "none"` - Controls slide-in animation direction

**New Properties:**
- `peekDirection` - Stores the animation direction
- `originalY` - Stores the original Y position for animation reference
- `animationTween` - Tracks the current animation tween (if any)

**New Method:**
```typescript
public setTextAnimated(text: string, animated: boolean = true): void
```
- Updates text with slide-in animation
- **Top direction:** Slides in from above (30px offset, fades in)
- **Bottom direction:** Slides in from below (30px offset, fades in)
- **Animation:** 300ms duration with Cubic.easeOut easing
- Stops any existing animation before starting new one
- Falls back to instant update if `animated = false` or `peekDirection = "none"`

### 2. BattleBoardTextBoxes (`src/server/public/app/game/objects/BattleBoardTextBoxes.ts`)

**Updated Info Text Boxes:**
- `infoTop` - Added `peekDirection: "top"` (shows player turn info)
- `infoBottom` - Added `peekDirection: "bottom"` (shows phase info)

### 3. BattleBoard (`src/server/public/app/game/objects/BattleBoard.ts`)

**New Public Methods:**

```typescript
public updateTurnInfo(): void
```
- Updates top info box with "{Player Name}'s Turn"
- Automatically slides in from top with animation
- Called when game data loads or turn switches

```typescript
public updatePhaseInfo(phase: string): void
```
- Updates bottom info box with current phase
- Automatically slides in from bottom with animation
- Called during game phases: "Drawing Cards", "Mulligan", "Discarding Cards"

**Integration Points:**

1. **Turn Changes:**
   - `setGameData()` - Calls `updateTurnInfo()` when game loads
   - `switchTurn()` - Updates game data turn state and calls `updateTurnInfo()`

2. **Phase Changes:**
   - `animateCardDraw()` - Shows "Drawing Cards" when drawing animation starts
   - `animateCardDiscard()` - Shows "Discarding Cards" when discard animation starts
   - `showMulliganPrompt()` - Shows "Mulligan" when mulligan prompt appears

## Usage Examples

### For Turn Info (Top Box):
```typescript
// Automatically called when turn changes
battleBoard.updateTurnInfo();
// Result: "Player1's Turn" slides in from top
```

### For Phase Info (Bottom Box):
```typescript
// Called during game phases
battleBoard.updatePhaseInfo("Drawing Cards");
battleBoard.updatePhaseInfo("Mulligan");
battleBoard.updatePhaseInfo("Discarding Cards");
// Result: Phase text slides in from bottom
```

### Manual Text Update (No Animation):
```typescript
// Use setText() for instant update without animation
textBoxes.infoTop.setText("No animation");

// Or use setTextAnimated() with animated=false
textBoxes.infoTop.setTextAnimated("No animation", false);
```

## Animation Details

**Visual Effect:**
- Text starts 30px off-screen (above for top, below for bottom)
- Fades in from alpha 0 to 1
- Slides to final position over 300ms
- Uses Cubic.easeOut for smooth deceleration

**Performance:**
- Stops previous animation before starting new one (prevents overlap)
- Minimal resource usage (single tween per text box)
- No animation if peek direction is "none"

## TypeScript Compliance

✅ All changes type-safe with proper TypeScript interfaces
✅ No compilation errors
✅ TSDoc comments for all new methods
