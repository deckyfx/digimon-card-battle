# MockPlayer - Headless Player Client

A standalone headless client that simulates a real player: signs in, enters lobby, accepts/challenges, and plays battles.

## Features

- ✅ Acts like a real player (full auth flow)
- ✅ Lobby system integration (challenge/accept)
- ✅ **EdenTreaty WebSockets** - Type-safe WebSocket connections
- ✅ **Event-driven architecture** - WebSocket events trigger workflows
- ✅ **Graceful shutdown** - Handles SIGINT/SIGTERM and cleans up connections
- ✅ **Powerful ActionFlow engine** for complex behaviors
- ✅ Can run multiple instances
- ✅ Easy to extend with bot AI
- ✅ **Modular action system** - Each action in separate file for maintainability

## Quick Start

```bash
# Edit credentials in parameter.ts, then:
bun run mock:player
```

## Configuration

Edit `src/mock/player/parameter.ts`:

```typescript
export const PLAYER_CREDENTIALS = {
  username: "testuser",
  passwor: "password123",
};

export const DEFAULT_SERVER_URL = "http://localhost:3000";

export const MOCK_PLAYER_TENDENCY = "passive"; // or "active"
```

**Tendency:**
- **passive**: Waits to be challenged, accepts automatically (good for testing)
- **active**: Actively challenges other players in lobby (simulates real player behavior)

## Architecture

MockPlayer uses an **event-driven architecture** with **class-as-context pattern**:

- **EdenTreaty WebSockets**: Type-safe WebSocket connections with full type inference from server
- **Event-Driven Workflows**: WebSocket events trigger ActionFlow workflows (no polling!)
- **Class-as-Context**: `MockPlayerClient` instance implements `MockPlayerContext` and flows through pipeline
- **Type Safety**: Full TypeScript type inference from server to client
- **Modular Actions**: Each action in separate file (`/actions` directory)
- **State Management**: Actions mutate the class instance in place
- **Clean Orchestration**: Main client orchestrates action flows without complex state passing

### File Structure
```
src/mock/player/
├── index.ts              # Entry point
├── parameter.ts          # Configuration
├── MockPlayerClient.ts   # Main orchestrator (implements MockPlayerContext)
├── ActionFlow.ts         # Workflow engine
├── flows.example.ts      # ActionFlow examples
└── actions/              # Modular action flows
    ├── index.ts          # Action exports
    ├── types.ts          # MockPlayerContext interface
    ├── signin.ts         # Authentication action
    ├── player.ts         # Player info fetching (reusable)
    ├── lobby.ts          # Lobby connection action
    ├── challenge.ts      # Challenge handling action
    └── battle.ts         # Battle connection action
```

## How It Works

MockPlayer uses an **event-driven architecture** with EdenTreaty for type-safe API/WebSocket calls:

### Phase 1: Authentication ✅

**Signin Flow** - Authenticates using EdenTreaty REST API
- Type-safe API call: `eden.api.auth.signin.post({ username, password })`
- Full type inference from server routes
- Extracts and stores JWT cookie for authenticated requests

**Fetch Player Info Flow** - Gets player UUID from `/api/me`
- Reusable action that can be called anytime
- Returns player ID (UUID) and displayName
- Called after signin to get proper player ID for WebSocket operations

### Phase 2: Lobby Connection ✅

**Lobby Flow** - Connects to lobby WebSocket using EdenTreaty
- Type-safe WebSocket: `eden.ws.lobby.subscribe({})`
- Full message type inference from server schemas
- Sends "join" message with playerId and displayName
- Sets up event handlers for:
  - `players_list` → Updates local player list
  - `player_joined` / `player_left` → Updates presence
  - `challenge_received` → **Triggers accept challenge workflow** (passive mode)
  - `room_ready` → **Triggers battle connect workflow**

### Phase 3: Challenge System ✅

**Event-Driven Challenge Handling**

**Passive Mode**: Waits to be challenged
- When `challenge_received` event arrives → automatically accepts
- Sends `challenge_response` with `accepted: true`
- Waits for `room_ready` event from challenger

**Active Mode**: Actively challenges opponents ✅ FULLY WORKING
- Waits for players to join lobby (checks every 1s, timeout 5 minutes)
- Challenges first available player
- Sends `challenge` message with challenger/target info
- When `challenge_accepted` event arrives:
  - Creates battle room via `POST /api/battle/rooms` with authentication
  - Notifies both players via `notify_room_ready` WebSocket message
  - Waits for `room_ready` confirmation
  - Both players connect to battle successfully

### Phase 4: Battle Gameplay ✅

**Battle Flow** - Connects to battle WebSocket when room is ready
- Type-safe WebSocket: `eden.ws.battle.subscribe({})`
- Event-driven message handling:
  - `connected` → Confirms battle connection, sends `player_ready`
  - `both_ready` → Both players connected and ready
  - `pre_battle_data` → Receives player info, stage, and roles (challenger/challenged)
  - `turn_selection_waiting` → Waiting for opponent to select turn order
  - `turn_order_result` → Shows final turn order (first/second player)
  - More battle messages (TODO: implement battle actions and gameplay logic)

## Usage Examples

### Test Login and Lobby Connection
```bash
# Terminal 1: Start server
bun run dev

# Terminal 2: Start MockPlayer
bun run mock:player

# Expected output:
# 📋 === MockPlayer Starting ===
# 📋 📝 Signing in...
#    ✅ Signed in as testuser
# 📋 🚪 Entering lobby...
#    Connecting to ws://localhost:3000/ws/lobby...
#    ✅ Lobby WebSocket connected
# 📥 Lobby message: players_list
#    Players in lobby: 0
# 📋 ✅ Connected to lobby (passive mode)
# 📋 === MockPlayer in Lobby ===
# (Stays connected for 1 minute)
```

### Test with Multiple Players (Passive Mode)
```bash
# Terminal 1: Start server
bun run dev

# Terminal 2: MockPlayer
bun run mock:player

# Terminal 3: Real player via web browser
# Navigate to http://localhost:3000 and go to Battle Lobby
# You'll see "testuser" in the lobby
# MockPlayer will see: "➕ Player joined: YourUsername"
```

### Test Active Mode (Full Battle Flow)
```bash
# Terminal 1: Start server
bun run dev

# Terminal 2: Web browser
# Sign in as different user (e.g., "admin")
# Go to Battle Lobby and wait

# Terminal 3: MockPlayer in active mode
# Edit parameter.ts: MOCK_PLAYER_TENDENCY = "active"
bun run mock:player

# Expected output:
# 📋 === MockPlayer Starting ===
# 📋 📝 Signing in...
#    ✅ Signed in as testuser
# 📋 🎮 Fetching player info...
#    ✅ Player: testuser (ID: oRmnMEwHP_L6nh8YpY9GI)
# 📋 🚪 Entering lobby...
#    ✅ Lobby WebSocket connected
# 📋 ✅ Connected to lobby (active mode)
# 📋 🎯 Active mode: Looking for opponents...
# 📥 Lobby message: player_joined
#    ➕ Player joined: admin
#    📤 Sent challenge to admin
# 📥 Lobby message: challenge_accepted
#    ✅ Challenge accepted by opponent!
# 📋 📝 Challenge accepted! Creating battle room...
#    ✅ Battle room created: 0LQiDfP6gy
# 📋 🎮 Connecting to battle: 0LQiDfP6gy
#    ✅ Battle WebSocket connected
# 📥 Battle message: both_ready
#    ✅ Both players ready!
# 📥 Battle message: pre_battle_data
#    🎮 Pre-battle data received
# 📥 Battle message: turn_order_result
#    🎲 Turn order result: first/second
```

## ActionFlow Engine

MockPlayer uses a powerful workflow engine that supports:

✅ **Sequential steps** - Execute actions in order
✅ **Branching** - Conditional logic (if/else)
✅ **Switch cases** - Multiple conditions
✅ **Loops** - Repeat actions (for/while)
✅ **Wait conditions** - Wait for events
✅ **Nested flows** - Compose complex behaviors
✅ **Error handling** - Graceful error recovery

### Basic Example

```typescript
import { flow } from "./ActionFlow";

const loginFlow = flow()
  .log("Logging in...")
  .step(async (ctx) => {
    const token = await signIn(ctx.username, ctx.password);
    return { ...ctx, token };
  })
  .delay(1000)
  .log("Login successful!");

await loginFlow.execute({ username: "testbot" });
```

### Branching Example

```typescript
const lobbyFlow = flow()
  .branch(
    (ctx) => ctx.challenged,
    // If challenged
    flow()
      .log("Accepting challenge")
      .step((ctx) => acceptChallenge(ctx)),
    // If not challenged
    flow()
      .log("Challenging opponent")
      .step((ctx) => challengeOpponent(ctx))
  );
```

### Loop Example

```typescript
const playMultipleBattles = flow()
  .repeat(
    5,
    flow()
      .step((ctx) => joinBattle(ctx))
      .step((ctx) => playBattle(ctx))
      .log("Battle completed")
  );
```

### Wait for Condition

```typescript
const waitForChallenge = flow()
  .log("Waiting for challenge...")
  .waitFor(
    (ctx) => ctx.challenged,
    1000, // check every 1s
    30000 // timeout after 30s
  )
  .log("Challenge received!");
```

### Switch/Case Example

```typescript
const handleBattleResult = flow().switch(
  [
    [(ctx) => ctx.result === "win", flow().log("Victory!")],
    [(ctx) => ctx.result === "loss", flow().log("Defeat")],
  ],
  flow().log("Draw") // default case
);
```

### Complex Nested Flow

```typescript
const fullGameFlow = flow()
  .log("=== Starting MockPlayer ===")
  // Login
  .step((ctx) => loginFlow.execute(ctx))
  // Play multiple battles
  .while(
    (ctx) => ctx.battlesPlayed < 10,
    flow()
      .step((ctx) => lobbyFlow.execute(ctx))
      .step((ctx) => battleFlow.execute(ctx))
      .step((ctx) => ({ ...ctx, battlesPlayed: ctx.battlesPlayed + 1 }))
  )
  .log("=== Finished ===")
  .onError((error, ctx) => {
    console.error("Fatal error:", error);
    return ctx;
  });
```

See `flows.example.ts` for more examples!

## API Reference

### ActionFlow Methods

| Method | Description |
|--------|-------------|
| `.step(fn)` | Add a step that transforms context |
| `.log(msg)` | Log a message |
| `.delay(ms)` | Wait for duration |
| `.branch(condition, trueBranch, falseBranch?)` | If/else branching |
| `.switch(cases, defaultFlow?)` | Switch/case branching |
| `.repeat(times, flow)` | Repeat flow N times |
| `.while(condition, flow, maxIter?)` | Loop while condition is true |
| `.waitFor(condition, interval?, timeout?)` | Wait for condition |
| `.onError(handler)` | Set error handler |
| `.execute(ctx)` | Execute the flow |

### Context Type

```typescript
interface MockPlayerContext {
  username: string;
  token?: string;
  playerId?: string;
  inLobby: boolean;
  challenged: boolean;
  challengerId?: string;
  inBattle: boolean;
  battleResult?: "win" | "loss";
}
```

## Extending MockPlayer

1. **Add new actions** in `MockPlayerClient.ts`
2. **Create flows** in `flows.ts` using ActionFlow
3. **Configure behavior** in `parameter.ts`

Example - Auto-play turn order:
```typescript
const autoPlayFlow = flow()
  .step((ctx) => {
    if (ctx.turnSelection) {
      const option = Math.random() > 0.5 ? "Option A" : "Option B";
      client.send({ type: "turn_selection", selectedOption: option });
    }
    return ctx;
  });
```

## Graceful Shutdown

MockPlayer handles graceful shutdown automatically:

**Signal Handling**:
- **SIGINT** (Ctrl+C) - Closes WebSocket connections and exits cleanly
- **SIGTERM** - Closes WebSocket connections and exits cleanly
- **Uncaught Exceptions** - Logs error, cleans up, and exits with code 1
- **Unhandled Rejections** - Logs error, cleans up, and exits with code 1

**Cleanup Process**:
1. Closes lobby WebSocket connection
2. Closes battle WebSocket connection
3. Updates connection state
4. Exits process

**Usage**:
```bash
# Start MockPlayer
bun run mock:player

# Press Ctrl+C to exit gracefully
# Output:
# ⚠️  Received SIGINT - shutting down gracefully...
# 🧹 Cleaning up...
#    Closing lobby WebSocket...
#    Closing battle WebSocket...
# ✅ Cleanup complete
```

## Troubleshooting

**"Cannot connect"**
- Ensure server is running (`bun run dev`)
- Check `DEFAULT_SERVER_URL` in `parameter.ts`

**"Login failed"**
- Verify credentials exist in database
- Check username/password in `parameter.ts`

**"Flows not executing"**
- Check console for error messages
- Add `.log()` steps to debug flow execution
- Use `.onError()` to catch and handle errors

**"Process stuck on exit"**
- This is now fixed with graceful shutdown handlers
- Press Ctrl+C to trigger cleanup
- WebSocket connections are automatically closed
