# Digimon Card Battle - Work Log

## 2026-01-23 - Session Summary

### Overview
Fixed critical bugs in PreBattleScene and implemented card drawing animation system. All fixes tested and working correctly.

---

## 1. Fixed PreBattleScene Perspective Rendering

### Problem
Players were rendered based on server roles (Player 1 at bottom right, Player 2 at top left) instead of client perspective (Me vs Opponent). Each player should see themselves at bottom right regardless of whether they are Player 1 or Player 2 on the server.

### Root Cause
Server has no perspective - only player1 (challenger) and player2 (challenged). Client needs to transform this into me/opponent perspective where "me" is always bottom right.

### Solution
- Updated `renderPlayerAvatars()` to compare `playerId` with match data
- Determines "Am I player1 or player2?" then renders accordingly
- Transformed server's player1/player2 data into client's me/opponent perspective
- Each player now sees themselves at bottom right (blue border) and opponent at top left (red border)
- Updated `updatePlayerTurnLabels()` to use same perspective transformation

### Files Modified
- `/src/server/public/app/game/PreBattleScene.ts`
  - Lines 84-200: `renderPlayerAvatars()` with perspective transformation
  - Lines 529-552: `updatePlayerTurnLabels()` with perspective transformation

### Key Code Pattern
```typescript
const iAmPlayer1 = this.playerId === player1Id;
const myName = iAmPlayer1 ? player1Name : player2Name;
const opponentName = iAmPlayer1 ? player2Name : player1Name;
```

---

## 2. Fixed Deck Names Not Rendering

### Problem
Deck names showed hardcoded "Player Deck" and "Opponent Deck" instead of actual deck names from database.

### Root Cause
API endpoint `/api/battle/game-data/:roomId` didn't fetch or return deck names. Data was available in database (`players.activeDeckId`) but not included in API response.

### Solution
- Added `DeckStore` import to `apiBattle.ts`
- Updated `apiGetGameData()` to fetch active deck for both players:
  - Get `activeDeckId` from player record
  - Fetch deck details using `DeckStore.getPlayerDecks()`
  - Return deck name (defaults to "Unknown Deck" if not found)
- Updated API schema to include `deckName: t.String()`
- Updated TypeScript types (`GameDataFromAPI` and `GameData` interfaces)
- Updated BattleBoard to display actual deck names

### Files Modified
- `/src/server/api/apiBattle.ts`
  - Line 10: Added `import { DeckStore } from "@dbstore/DeckStore"`
  - Lines 361-381: Fetch my active deck name
  - Lines 373-381: Fetch opponent's active deck name
  - Lines 391, 399: Include deckName in API response
  - Lines 124, 132: Updated schema to include deckName field

- `/src/server/public/app/game/objects/BattleBoard.ts`
  - Lines 18, 27: Added `deckName: string` to `GameDataFromAPI` interface
  - Lines 44, 53: Added `deckName: string` to `GameData` interface
  - Line 931: Display `${this.gameData.me.deckName}`
  - Line 937: Display `${this.gameData.opponent.deckName}`

---

## 3. Fixed Turn Order Selection Bug ⭐ CRITICAL

### Problem
When challenged player picked "2nd" turn card, they actually got 1st turn. The turn selection was completely inverted.

### Root Cause
Server randomizes which option (A/B) maps to first/second turn to prevent pattern recognition:

```typescript
// Server (BattleGame.ts lines 139-143)
const firstIsA = Math.random() < 0.5;
const turnOrderOptions = [
  { label: "Option A", value: firstIsA ? "first" : "second" },
  { label: "Option B", value: firstIsA ? "second" : "first" },
];
```

Client was hardcoding the mapping:
```typescript
// Client (PreBattleScene.ts - OLD CODE)
this.battleWS.selectTurnOrder(turnOrder === "1st" ? "Option A" : "Option B");
```

This assumed:
- Card labeled "1st" → Always "Option A"
- Card labeled "2nd" → Always "Option B"

But server might have Option A = second, Option B = first!

### Solution
1. Added `turnOrderOptions` property to store server's option mapping
2. Store options when `turn_selection_prompt` is received from server
3. Use server's mapping to determine correct option for each card
4. Map visual selection ("1st"/"2nd") to correct server option (A/B) dynamically

### Files Modified
- `/src/server/public/app/game/PreBattleScene.ts`
  - Line 27: Added `private turnOrderOptions` property
  - Lines 277-279: Store options from `turn_selection_prompt` message
  - Lines 415-429: Parse server options and determine correct mapping
  - Lines 453-483: Updated `handleCardFlip()` to use server mapping

### Key Code Logic
```typescript
// Find which option is first/second from server data
const optionA = this.turnOrderOptions.find(opt => opt.label === "Option A");
const optionB = this.turnOrderOptions.find(opt => opt.label === "Option B");

const firstTurnOption = optionA.value === "first" ? "Option A" : "Option B";
const secondTurnOption = optionA.value === "second" ? "Option A" : "Option B";

// Map visual turn order to server option using server's mapping
const selectedOption = turnOrder === "1st" ? firstTurnOption : secondTurnOption;
```

### Debug Logging
```
🎲 Server options: Option A = first, Option B = second
   First turn = Option A, Second turn = Option B
Player selected: 2nd turn
   Sending to server: Option B
```

---

## 4. Card Drawing Animation System (Already Working)

### Background
This was implemented in a previous session and is working correctly. Documenting for reference.

### Features
- Server-authoritative card draw broadcasting
- Each draw sends `playerId`, `cardUniqueId`, `handSlot`
- Animation queue system prevents overlapping animations
- Both players see opponent's card draws animated
- Sequential processing (~800ms per card: 300ms flip + 400ms move)

### Flow
1. **Server**: `BattleGame.phaseDrawing()` broadcasts `card_drawn` event
2. **Client**: `InBattleScene` receives event via WebSocket
3. **BattleBoard**: `queueCardDraw()` adds to animation queue
4. **Animation**: `processNextAnimation()` → `animateCardDraw()` → `drawCardToHandTarget()`

### Files Involved
- `/src/server/game/BattleGame.ts` - Server-side drawing and broadcasting
- `/src/server/public/app/game/InBattleScene.ts` - WebSocket handler registration
- `/src/server/public/app/game/BattleWebSocket.ts` - Message handling
- `/src/server/public/app/game/objects/BattleBoard.ts` - Animation queue and card drawing

---

## Working Features (Confirmed)

✅ PreBattleScene perspective rendering (me vs opponent)
✅ Deck names displaying correctly from database
✅ Turn order selection working correctly (no more inversion)
✅ Card drawing animation system
✅ Animation queue (sequential, no jumping)
✅ Both players see opponent's card draws animated
✅ Server-authoritative card tracking with uniqueId
✅ Perspective transformation in VS animation

---

## Technical Patterns for Future Reference

### Perspective Transformation Pattern
Use this pattern anywhere the client needs to transform server's player1/player2 into me/opponent:

```typescript
const iAmPlayer1 = this.playerId === player1Id;
const myData = iAmPlayer1 ? player1Data : player2Data;
const opponentData = iAmPlayer1 ? player2Data : player1Data;
```

**Applied in:**
- PreBattleScene avatar rendering
- Turn order display in VS animation
- Should be applied to any future client UI

### Server-Client Communication Pattern
When server has randomized/dynamic data that client needs:

1. Server sends the mapping in initial message
2. Client stores the mapping
3. Client uses stored mapping to make correct decisions
4. Don't hardcode assumptions about server data

**Example:** Turn order options (this bug!)

---

## Code Quality

- All TypeScript checks passing ✅
- No compilation errors ✅
- All fixes tested and working ✅
- Proper error handling and logging ✅

---

## Next Steps for Tomorrow

### Potential Next Tasks
1. Continue implementing battle phases (currently at drawing phase)
2. Add hand card interaction (play cards, attack, support)
3. Implement DP system and digivolution
4. Add turn management and phase transitions
5. Implement card effects system

### Known Issues
None identified in today's work.

---

## Notes

- Server uses `uniqueId` format: `${cardNumber}_${playerKey}_${index}` (e.g., "006_p1_18")
- Client preserves server's uniqueId in card tracking
- Animation timing: 300ms flip + 400ms move + 100ms buffer = ~800ms per card
- Turn selection timeout: 1000 seconds (for debugging, should be reduced for production)

---

## Commit History for Today

- `d0062ac` - Implement card drawing animation system with sequential queue
- (Additional commits for today's fixes to be made)
