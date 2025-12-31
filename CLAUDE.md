# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Digimon card battle game built with Bun, Elysia, React, and SQLite. Features real-time multiplayer battles via WebSockets with server-authoritative game state management.

## Development Commands

### Server & Development
```bash
bun run dev              # Run main entry point
bun run server           # Run dev server with hot reload
```

### Database Management

**Commands:**
```bash
bun run db:generate              # Generate Drizzle schema migrations
bun run db:push                  # Push schema changes to database
bun run db:migrate-master-cards  # Migrate master cards (SQL-based, 301 cards)
bun run db:export-master-cards   # Export current DB data to new migration file
bun run db:seed                  # Seed database with initial data
```

**Fresh Database Setup:**
```bash
bun run db:push                  # 1. Create/update schema
bun run db:migrate-master-cards  # 2. Load all 301 cards with effects
bun run db:seed                  # 3. Add initial player/game data
```

## Architecture

### Backend Stack
- **Framework**: Elysia.js (type-safe web framework)
- **Database**: SQLite via Drizzle ORM (schema in `src/db/schema.ts`)
- **Server Structure**:
  - REST API routes in `src/server/routes/`
  - WebSocket handlers for lobby (`lobby-ws.ts`) and battle (`battle-ws.ts`)
  - Static file serving for frontend assets

### Frontend Stack
- **Framework**: React 19 with TypeScript
- **Pages**: Component-based routing in `src/web/pages/`
- **API Layer**: Centralized in `src/web/api.ts`
- **WebSocket Hooks**: `useLobbySocket.ts` for lobby management (battle WebSocket integration pending rewrite)

### Game System Architecture
Core game logic classes in `src/system/`:

- **Card System**:
  - `types.ts` - Shared type definitions (Specialty, DigimonLevel, CardType)
  - `MasterCards.ts` - Card data registry
  - `PlayerCard.ts` - Player-owned card instances with statistics

- **Deck System**:
  - `PlayerDeck.ts` - Deck model with validation
  - `DeckValidation.ts` - Deck building rules

- **Partner System**:
  - `PlayerPartner.ts` - Partner Digimon with progression
  - `PartnerConfig.ts` - Partner-specific configuration

- **Battle System**:
  - `BattleServer.ts` - **Server-authoritative battle manager with effect execution**

**IMPORTANT**: All battle logic executes server-side in `BattleServer.ts`. This manages game state, effect execution, and WebSocket communication. Clients only receive state updates and send action requests.

### Battle System Flow

Server-side state machine (`BattleServer.ts`):
1. **Setup Phase**: Draw → Mulligan → Select Active Digimon
2. **Preparation Phase**: Armor Digivolution → DP Build → Digivolution
3. **Battle Phase**: Attack Selection → Support → Effect Execution → Damage Resolution
4. **Turn Management**: Server determines turn order and enforces rules

Key concepts:
- All game state lives in `BattleServer` class
- Phase transitions enforced server-side
- Effect execution via JavaScript scripts with EffectRunner
- Client actions validated before application
- WebSocket messages for real-time state updates

### Database Schema Structure

Core entities (see `src/db/schema.ts` for complete schema):

- **Players** (`players`): Account data, win/loss records, active deck reference
- **Master Cards** (`master_cards`): Card templates with stats and abilities
- **Player Cards** (`player_cards`): Ownership tracking, usage statistics per player
- **Decks** (`player_decks`, `deck_cards`): Deck metadata and card associations
- **Partners** (`player_partners`): Registered partner Digimon with progression/levels
- **Lobbies** (`battle_lobbies`): Matchmaking and battle preparation
- **Battle History** (`battle_history`): Completed battle records

### WebSocket Integration

Two WebSocket endpoints handle real-time features:

1. **Lobby WebSocket** (`/ws/lobby`):
   - Matchmaking and lobby management
   - Player ready states
   - Triggers battle creation when both players ready

2. **Battle WebSocket** (`/ws/battle`):
   - Real-time battle state synchronization
   - Player action handling (draw, play, attack)
   - Phase progression and win condition detection

## Key Design Patterns

### Server-Side Authority
All battle logic executes server-side. Clients cannot directly manipulate game state. This prevents cheating and ensures consistent game rules.

### Type-Safe WebSocket Messages
All WebSocket communication uses TypeScript discriminated unions (`ServerMessage` | `ClientMessage`) for type safety across the client-server boundary.

### Phase-Based State Machine
Battle progresses through explicit phases with validation at each transition. Invalid actions for current phase are rejected.

### Database-First Design
Drizzle ORM schema is the source of truth. Use `db:generate` and `db:push` workflow for schema changes.
