# Battle Arena & Lobby System Implementation Plan

## Overview
Implement a real-time multiplayer battle system with lobby management using Elysia WebSocket.

## Features
1. Host Game - Create a lobby with custom name
2. Join Game - Browse and join available lobbies
3. Lobby Room - See players, peek opponent deck, Ready/Leave buttons
4. Battle Arena - Real-time battle when both players ready

---

## Phase 1: Database Schema

**File:** `src/db/schema.ts`

Add new table for lobbies:
```typescript
export const battleLobbies = sqliteTable("battle_lobbies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  hostPlayerId: text("host_player_id").notNull().references(() => players.id),
  guestPlayerId: text("guest_player_id").references(() => players.id),
  hostReady: integer("host_ready", { mode: "boolean" }).notNull().default(false),
  guestReady: integer("guest_ready", { mode: "boolean" }).notNull().default(false),
  status: text("status").notNull().default("waiting"), // waiting, ready, in_battle, finished
  battleId: text("battle_id"), // Links to active battle when started
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
```

---

## Phase 2: WebSocket Server

**File:** `src/server/routes/lobby-ws.ts`

### Connection Management
```typescript
// Track connected clients per lobby
const lobbyConnections = new Map<string, Set<ServerWebSocket>>();

// Message types
type WSMessage =
  | { type: "join_lobby"; lobbyId: string; playerId: string }
  | { type: "leave_lobby" }
  | { type: "ready"; ready: boolean }
  | { type: "peek_deck"; targetPlayerId: string }
  | { type: "start_battle" };

type WSResponse =
  | { type: "lobby_state"; lobby: LobbyState }
  | { type: "player_joined"; player: Player }
  | { type: "player_left"; playerId: string }
  | { type: "ready_changed"; playerId: string; ready: boolean }
  | { type: "deck_peek"; deck: PlayerDeck }
  | { type: "battle_started"; battleId: string }
  | { type: "error"; message: string };
```

### WebSocket Handler (Elysia Pattern)
```typescript
// Reference: https://elysiajs.com/patterns/websocket
export const lobbyWsRoutes = new Elysia()
  .ws("/ws/lobby", {
    body: t.Object({
      type: t.String(),
      // ... other fields
    }),
    open(ws) {
      // Connection opened, wait for join message
    },
    message(ws, message) {
      // Handle: join_lobby, leave_lobby, ready, peek_deck
      // Broadcast updates to all lobby participants
    },
    close(ws) {
      // Remove from lobby, notify others
      // If host leaves, close lobby
      // If guest leaves, update lobby status
    }
  });
```

---

## Phase 3: Lobby REST API

**File:** `src/server/routes/lobbies.ts`

### Endpoints
- `GET /api/lobbies` - List all lobbies with status
- `POST /api/lobbies` - Create new lobby (host)
- `GET /api/lobbies/:id` - Get lobby details
- `POST /api/lobbies/:id/join` - Join lobby (guest)
- `POST /api/lobbies/:id/leave` - Leave lobby
- `DELETE /api/lobbies/:id` - Delete lobby (host only)

### Validation
- Check player has activeDeckId before hosting/joining
- Prevent joining full lobbies
- Prevent joining own lobby

---

## Phase 4: Frontend Pages

### 4.1 Update MainMenu.tsx
Add Host Game and Join Game buttons with active deck validation:
```typescript
const handleHostGame = () => {
  if (!currentPlayer?.activeDeckId) {
    alert("You need an active deck to host a game");
    return;
  }
  // Show host dialog
};
```

### 4.2 New Page: LobbyList.tsx
- Fetch and display all lobbies
- Show: lobby name, host name, status (waiting/in_battle)
- Click to join (if waiting and has active deck)
- Host game button with lobby name input

### 4.3 New Page: LobbyRoom.tsx
- WebSocket connection to `/ws/lobby`
- Display both players (host + guest)
- "Peek Deck" button for opponent
- "Ready" toggle button
- "Leave" button
- When both ready → navigate to battle arena

### 4.4 New Page: BattleArena.tsx
- WebSocket connection for real-time battle updates
- Display battle state from existing BattleArena system
- Phase-based UI (draw, select, battle, support, etc.)

---

## Phase 5: Frontend WebSocket Hook

**File:** `src/web/hooks/useLobbySocket.ts`

```typescript
export function useLobbySocket(lobbyId: string, playerId: string) {
  const [lobbyState, setLobbyState] = useState<LobbyState | null>(null);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket(`ws://${location.host}/ws/lobby`);

    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify({ type: "join_lobby", lobbyId, playerId }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      // Handle different message types
    };

    ws.onclose = () => setConnected(false);

    wsRef.current = ws;
    return () => ws.close();
  }, [lobbyId, playerId]);

  const setReady = (ready: boolean) => {
    wsRef.current?.send(JSON.stringify({ type: "ready", ready }));
  };

  const leaveLobby = () => {
    wsRef.current?.send(JSON.stringify({ type: "leave_lobby" }));
  };

  return { lobbyState, connected, setReady, leaveLobby };
}
```

---

## Phase 6: App Routing

**File:** `src/web/App.tsx`

Add new routes:
```typescript
// Route types
| { page: "lobbies"; playerId: string }
| { page: "lobby"; lobbyId: string; playerId: string }
| { page: "battle-arena"; battleId: string; playerId: string }

// Route parsing
/lobbies/:playerId → LobbyList
/lobby/:lobbyId/:playerId → LobbyRoom
/battle/:battleId/:playerId → BattleArena
```

---

## Implementation Order

1. **Database**: Add `battleLobbies` table, run migration
2. **REST API**: Create `lobbies.ts` routes for CRUD operations
3. **WebSocket**: Create `lobby-ws.ts` with connection management
4. **Frontend API**: Add lobby API methods to `api.ts`
5. **Hook**: Create `useLobbySocket.ts` hook
6. **Pages**: Create LobbyList, LobbyRoom pages
7. **MainMenu**: Add Host/Join buttons with validation
8. **Battle Integration**: Connect lobby ready state to existing battle system

---

## Files to Create/Modify

### New Files
- `src/server/routes/lobbies.ts` (new)
- `src/server/routes/lobby-ws.ts` (new)
- `src/web/hooks/useLobbySocket.ts` (new)
- `src/web/pages/LobbyList.tsx` (new)
- `src/web/pages/LobbyRoom.tsx` (new)
- `src/web/pages/BattleArena.tsx` (new)

### Modify Files
- `src/db/schema.ts` - Add battleLobbies table
- `src/server/index.ts` - Add lobby routes and WebSocket
- `src/web/api.ts` - Add lobby API methods
- `src/web/App.tsx` - Add new routes
- `src/web/pages/MainMenu.tsx` - Add Host/Join buttons

---

## WebSocket Message Flow

```
[Host creates lobby via REST API]
     ↓
[Host connects to /ws/lobby, sends join_lobby]
     ↓
[Guest clicks Join, connects to /ws/lobby]
     ↓
[Both receive lobby_state with player info]
     ↓
[Either clicks "Peek Deck" → receive deck_peek response]
     ↓
[Host clicks Ready → broadcast ready_changed]
     ↓
[Guest clicks Ready → broadcast ready_changed]
     ↓
[Server detects both ready → creates battle, broadcasts battle_started]
     ↓
[Both navigate to /battle/:battleId/:playerId]
```

---

## Elysia WebSocket Reference

From https://elysiajs.com/patterns/websocket:

```typescript
import { Elysia, t } from 'elysia'

new Elysia()
    .ws('/ws', {
        // Validate incoming message
        body: t.Object({
            message: t.String()
        }),
        query: t.Object({
            id: t.String()
        }),
        open(ws) {
            // New connection
        },
        message(ws, message) {
            // Handle message
            ws.send({ response: "ok" })
        },
        close(ws) {
            // Connection closed
        }
    })
    .listen(3000)
```

Key points:
- Uses Bun's uWebSocket under the hood
- Supports schema validation for messages
- `ws.send()` to send messages
- `ws.data` contains query/params/headers
