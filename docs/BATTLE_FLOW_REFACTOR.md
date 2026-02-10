# Battle Flow Refactor - Streamlined Design

## Overview

Reorganized the battle system to be more streamlined, easier to debug, and allow admin testing through mock battles.

## New Flow Design

### Player-to-Player Battle Flow

1. **Player 1 Enters Lobby** - Connects to `/ws/lobby`
2. **Player 2 Enters Lobby** - Connects to `/ws/lobby`
3. **Player 1 Challenges Player 2** - Via WebSocket message
4. **Player 2 Accepts Challenge** - Via WebSocket response
5. **Player 1 Creates Battle Room** - HTTP POST `/api/battle/rooms` with `{ opponentId }`
6. **Player 1 Notifies Player 2** - WebSocket message with `roomId`
7. **Both Players Navigate** - Both go to `/battle?roomId=xxx`
8. **Player 1 Connects to Battle** - WebSocket `/ws/battle`, sends "ready" message
9. **Player 2 Connects to Battle** - WebSocket `/ws/battle`, sends "ready" message
10. **Game Starts** - When both players are ready, game begins

### Admin Testing Flow

Admin can bypass the lobby matchmaking flow:

1. **Admin Creates Mock Battle** - HTTP POST `/api/battle/dev?playAs=player1`
   - Backend automatically selects first 2 players from database
   - Creates battle room in database with proper room ID
2. **Admin Navigates** - Goes to `/battle?dev=true&as=player1` (or `player2`)
3. **BattleArena Loader** - Calls `/api/battle/dev` API on page load
4. **Game Loads** - Admin plays as specified player against mock opponent

## Implemented Components

### ✅ Database Schema

**`battle_rooms` Table**:
```typescript
{
  id: string (nanoid)
  player1Id: string (FK → players) // Challenger (initiator)
  player2Id: string (FK → players) // Challenged (acceptor)
  status: "waiting" | "in_progress" | "completed" | "cancelled"
  createdAt: timestamp
  startedAt: timestamp (nullable)
  endedAt: timestamp (nullable)
  winnerId: string (nullable, FK → players)
}
```

**Design Decisions**:
- **Player1 = Challenger** - Convention that player1 is always the challenge initiator
- **No Ready State** - Ready tracking is volatile and handled in-memory by BattleManager/WebSocket
- **Persistent Status** - Only battle lifecycle status is persisted (waiting → in_progress → completed/cancelled)

### ✅ BattleRoomStore

Complete database abstraction layer:

- `createRoom(player1Id, player2Id)` - Create new battle room (player1 = challenger)
- `getRoomById(roomId)` - Get room with full player details
- `getActiveRoomsByPlayers(playerIds)` - Find active rooms for players
- `updateRoomStatus(roomId, status)` - Update room status with auto-timestamps
- `setWinner(roomId, winnerId)` - Set winner and complete battle
- `getAllRooms(limit)` - Admin/debug endpoint
- `cancelRoom(roomId)` - Cancel a battle room
- `isPlayerInRoom(roomId, playerId)` - Check player participation

### ✅ BattleManager Updates

Enhanced to work with room IDs:

- `createBattleForRoom(roomId, p1Id, p1Name, p2Id, p2Name)` - New primary method
- `createBattle()` - Legacy compatibility with temporary room IDs
- `getRoomIdByPlayer(playerId)` - Get room ID from player ID
- All internal maps now use `roomId` as keys

### ✅ HTTP API Endpoints

**`POST /api/battle/rooms`** - Create battle room (Step 5)
```typescript
Body: { opponentId: string }
Response: { roomId, player1Id, player1Name, player2Id, player2Name, status }
```

**`GET /api/battle/rooms/:roomId`** - Get room data
```typescript
Response: {
  roomId, player1Id, player1Name, player2Id, player2Name,
  status, createdAt, startedAt
}
```
Note: Ready state NOT included - tracked in-memory via WebSocket

**`POST /api/battle/dev`** - Admin dev battle creation
```typescript
Query: { playAs?: "player1" | "player2" }
Response: { roomId, player1Id, player1Name, player2Id, player2Name, playAs }
```

### ✅ Frontend Updates

**BattleArena.tsx**:
- Updated loader to use new API format with `roomId`
- Dev mode flow creates room via `/api/battle/dev`
- Normal flow fetches room via `/api/battle/rooms/:roomId`
- Passes `roomId` to Phaser game for WebSocket connection

## ✅ Completed - Lobby Flow (Steps 1-7)

**Clearer Event Flow** (No more "pending" confusion):
1. P1 challenges P2 → WebSocket `challenge`
2. P2 accepts → P1 receives `challenge_accepted` event
3. P1 creates room → HTTP POST returns roomId
4. P1 notifies → WebSocket `notify_room_ready` with roomId
5. Backend broadcasts → Both receive `room_ready` with actual roomId
6. Both navigate → `/battle?roomId=xxx`

**Key Improvements**:
- ✅ Decoupled HTTP API from WebSocket (no circular dependency)
- ✅ Go-style error handling with `tryError`
- ✅ Clearer, more verbose event names
- ✅ P1 controls room creation and notification

### Lobby WebSocket (`/ws/lobby`)
- ✅ Added `challenge_accepted` message (not "room_ready pending")
- ✅ Added `notify_room_ready` incoming message (from P1)
- ✅ Broadcasts `room_ready` with actual roomId to both players

### Frontend Lobby (`BattleLobby.tsx`)
- ✅ Handle `challenge_accepted` → P1 creates room via HTTP
- ✅ P1 sends `notify_room_ready` via WebSocket after room creation
- ✅ Both players receive `room_ready` → navigate to battle
- ✅ Using go-style `tryError` for error handling

### Backend Integration
- ✅ HTTP API doesn't call WebSocket functions (fully decoupled)
- ✅ P1 triggers room notification after getting roomId
- ✅ Database room created before navigation

## ✅ Completed - Battle Flow (Steps 8-10)

**Battle WebSocket** (`/ws/battle`) - Ready State Tracking:
- ✅ Accept `roomId` parameter from connection URL
- ✅ Add "player_ready" incoming message type (Steps 8-9)
- ✅ Track ready state per room in BattleManager (in-memory)
- ✅ Emit "both_ready" outgoing message when both players ready (Step 10)
- ✅ Use BattleManager's `createBattleForRoom()` with database roomId
- ✅ Create battle instance when first player_ready received (fetches room data)
- 🔲 Update room status to "in_progress" when game starts (TODO)

**Phaser Scene** (`PreBattleScene.ts`):
- ✅ Read `roomId` from Phaser registry (passed from BattleArena)
- ✅ Connect to `/ws/battle` with roomId parameter
- ✅ Send "player_ready" message immediately after connecting
- ✅ Wait for "both_ready" message before starting game logic
- ✅ Display "Waiting for opponent..." while waiting

**BattleManager Updates**:
- ✅ Added `roomReadyStates` map for in-memory ready tracking
- ✅ Added `setPlayerReady()` method - returns true when both ready
- ✅ Added `areBothPlayersReady()` and `getRoomReadyState()` helpers
- ✅ Cleanup ready state when battle ends

**BattleHandler Updates**:
- ✅ Made `handleBattleMessage` async for database queries
- ✅ "connect" message validates roomId
- ✅ "player_ready" creates battle if doesn't exist (fetches room data)
- ✅ Sends "waiting_for_opponent" or "both_ready" based on state

**BattleWebSocket.ts Updates**:
- ✅ Accept `roomId` in `connect()` method
- ✅ Send both "connect" and "player_ready" on connection
- ✅ Handle "waiting_for_opponent" message
- ✅ Handle "both_ready" message → triggers game start

## Optional Future Enhancements

**Admin Tools**:
- ❌ Create "Test Battle" button on admin page
- ❌ Allow admin to select which player to play as
- ❌ Direct link to battle room with dev mode

**Battle Tracking**:
- ❌ Update room status to "completed" when battle ends
- ❌ Record winner in database
- ❌ Player win/loss statistics

## Benefits of New Design

1. **Clearer Flow** - Each step has a clear purpose and responsibility
2. **Database-Backed** - All battles tracked in database for debugging
3. **Admin Testing** - Easy to create mock battles without lobby matchmaking
4. **Better State Management** - Room status and ready state in database
5. **Easier Debugging** - Can inspect `battle_rooms` table to see all active battles
6. **Scalability** - Room-based design makes it easier to add features like spectators

## Testing Plan

### Admin Dev Mode Testing
1. Navigate to `/battle?dev=true&as=player1`
2. Verify battle room created with first 2 players from DB
3. Verify Phaser game loads with correct player ID
4. Verify WebSocket connection works

### Normal Flow Testing (TODO)
1. Player 1 and Player 2 both join lobby
2. Player 1 challenges Player 2
3. Player 2 accepts
4. Verify room created via HTTP
5. Verify both navigate to `/battle?roomId=xxx`
6. Verify both connect to WebSocket
7. Verify "ready" messages work
8. Verify game starts when both ready

## Database Migration

Migration already applied via `bun run db:push`:
- Added `battle_rooms` table
- Added foreign key constraints to `players`
- Added indexes for performance

## API Documentation

All endpoints documented with TSDoc comments and TypeBox schemas for full type safety.
