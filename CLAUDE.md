
Default to using Bun instead of Node.js.

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.

## Development Instructions

- **NEVER run the server** - The user will run the server manually using `bun run dev`
- **ALWAYS run `bunx tsc --noEmit`** after making code changes to ensure no TypeScript errors
- **NEVER cast to `any` or `unknown`** - Use proper TypeScript types for all variables and function parameters
- **ALWAYS use EdenTreaty for all API access** - Use the `Eden` client from `@react-app/lib/api` for type-safe API calls, never use `fetch` directly
- **ALWAYS use `dbModel` for API schemas** - Import `dbModel` from `@src/db/model` and use `dbModel.select.tableName` or `dbModel.insert.tableName` to spread database schema types into TypeBox schemas. NEVER use `t.Any()` for database types.
- **ALWAYS infer query types from schema** - Use `Static<typeof schemaName.query>` from Elysia to infer TypeScript types from TypeBox schemas instead of manually defining interfaces.
- **ALWAYS use Store classes for database operations** - Use Store classes from `@dbstore/` for all database operations instead of direct SQL queries. Stores provide business logic, validation, and single source of truth.

## Battle System Architecture

**IMPORTANT**: Before implementing any new battle phases or card interactions, read the comprehensive documentation:

📖 **[Server-Client Card Data Flow Documentation](docs/SERVER_CLIENT_CARD_FLOW.md)**

This documentation defines:
- **Server as Source of Truth** pattern for game state management
- **Client as Presentation Layer** pattern for animations and UI
- **Tentative Move with Confirmation** pattern for user actions
- **Position Management** rules and validation
- **Stat Modification** handling and reset patterns
- **Animation Queue** system for sequential effects
- **Message Flow Patterns** for all phase types
- **Error Handling** guidelines for robustness

**Key Principles**:
1. Server validates all moves and owns card positions
2. Client animates tentatively before server confirms
3. Stats are calculated server-side, never client-side
4. Use typed WebSocket messages from schema (single source of truth)
5. Always reset stats by reloading from database + applying partner corrections

**For New Phase Implementation**:
- Follow Pattern 1 (Immediate) for simple state changes (draw, discard)
- Follow Pattern 2 (Tentative) for user confirmations (digivolve, attack)
- Follow Pattern 3 (Observer) for opponent notifications
- See phase-specific examples: Mulligan, Active Selection, Digivolve, Attack

## Card Display Logic

The `CardImage` component (`src/server/public/app/components/CardImage.tsx`) handles card image rendering with badges and icons. This logic is based on `legacy/src/webgl/objects/Card.ts`.

### Badge Logic (Top-Left Corner)
- **Option cards**: No badge displayed
- **Partner cards**: Display "Rp" badge (`/assets/icons/badge-rp.svg`)
- **Regular Digimon cards**: Display level-based badge (R, C, U, A) from `/assets/icons/badge-{level}.svg`

### Icon Logic (Top-Right Corner)
- **Digivolve options**: Display digivolve icon (`/assets/icons/icon-digivolve.svg`)
  - Detected by: `card.type === "option"` AND `card.name` contains "digivolve"
- **Regular options**: Display option icon (`/assets/icons/icon-option.svg`)
- **Digimon cards**: Display specialty icon based on `card.specialty`:
  - Fire → `/assets/icons/icon-fire.svg`
  - Ice → `/assets/icons/icon-ice.svg`
  - Nature → `/assets/icons/icon-nature.svg`
  - Dark/Darkness → `/assets/icons/icon-darkness.svg`
  - Rare → `/assets/icons/icon-rare.svg`

### Available Icon Assets
Located in `/src/server/public/assets/icons/`:
- Badges: `badge-r.svg`, `badge-c.svg`, `badge-u.svg`, `badge-a.svg`, `badge-rp.svg`
- Icons: `icon-fire.svg`, `icon-ice.svg`, `icon-nature.svg`, `icon-darkness.svg`, `icon-rare.svg`, `icon-digivolve.svg`, `icon-option.svg`
- Selection badges: `badge-select-ok.svg`, `badge-select-half.svg`, `badge-select-quarter.svg`

## Server-Side Pagination and Filtering

The Card Database page (`CardDatabase.tsx`) uses server-side pagination and filtering via the `/api/master-cards` endpoint.

### API Query Parameters
- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 50, max: 100)
- `search` (string, optional): Search by card name
- `specialty` (string, optional): Filter by specialty (fire, ice, nature, dark, rare)
- `rank` (string, optional): Filter by rank (R, C, U, A, partner)
- `optionType` (string, optional): Filter option cards (regular, digivolve)
- `sortBy` (string, optional): Sort column (number, name, type, level, specialty, hp, dpr)
- `sortOrder` ("asc" | "desc", optional): Sort direction (default: "asc")

### Filter Logic
- **All filters are case-insensitive** using SQL LOWER()/UPPER() functions
- **Digimon cards**: Filter by `specialty` (card.specialty) and `rank` (card.level or card.isPartner)
- **Option cards**: Filter by `optionType`:
  - `digivolve`: card.type === "option" AND card.name contains "digivolve"
  - `regular`: card.type === "option" AND card.name does NOT contain "digivolve"
- **Search**: Case-insensitive LIKE query on card.name

### API Response
Returns paginated data with metadata:
```typescript
{
  success: boolean,
  message: string,
  data: MasterCard[],
  pagination: {
    page: number,
    limit: number,
    total: number,
    totalPages: number
  }
}
```

### Sorting Logic
- Clickable column headers for sorting (number, name, type, level, specialty, hp, dpr)
- Toggle sort order: clicking same column toggles asc/desc
- Visual indicators: Font Awesome icons (fa-sort, fa-sort-up, fa-sort-down)
- Default sort: number ascending

### Frontend Implementation
- Reset to page 1 when filters change
- Use `useEffect` with dependencies: `[page, search, specialty, rank, optionType, sortBy, sortOrder]`
- Send query parameters via EdenTreaty: `Eden.api["master-cards"].get({ query: { ... } })`
- Loading state: Show overlay only on card list section, keep filters and pagination visible
- Sort state: Track `sortBy` and `sortOrder` separately
- **Search debouncing**: 500ms delay after user stops typing before triggering API call
  - `searchInput`: Immediate state for input field
  - `search`: Debounced state used in API query
  - Automatic page reset to 1 when search changes

## Admin Features

### Give Cards to Players

Admin tool to give cards to players for testing purposes (`/admin/give-cards`).

**API Endpoints**:
- `GET /api/players` - Get all players
- `POST /api/players/give-card` - Give cards to a player
  - Body: `{ playerId: string, cardId: string, quantity: number }`
  - Updates `player_cards` table (adds or increments `numOwned`)

**Features**:
- Player selection dropdown (deduplicated by ID)
- Card search and type filtering (Digimon/Option)
- Quantity input (1-99)
- Individual card giving with "+Give Nx" buttons
- Success/error messages
- Based on legacy `ObtainCard.tsx` component
- **Server-side pagination**: 50 cards per page with pagination controls
- **Loading overlay**: Shows spinner only on card grid, keeps controls visible
- **Filter reset**: Automatically resets to page 1 when search/filter changes

**Database Logic**:
- If player already owns the card → increment `numOwned`
- If player doesn't own the card → insert new record with `numOwned = quantity`
- All operations in `player_cards` table with player/card references

## Store Pattern (Repository/Data Access Layer)

All database operations MUST use Store classes located in `src/db/stores/` (import via `@dbstore/`). This provides:
- **Single Source of Truth**: Centralized database operations and business logic
- **DRY Principle**: Avoid duplicating SQL queries and validation logic across codebase
- **Business Logic Enforcement**: Rules like "max 6 unique cards per player" enforced in one place
- **Type Safety**: Full TypeScript support with proper return types
- **Maintainability**: Changes to database operations only need to be made in one location

### Architecture Guidelines

**Store Class Structure**:
```typescript
// src/db/stores/ModelStore.ts
import { db } from "@src/db";
import { tableName } from "@src/db/schema";
import { eq, and } from "drizzle-orm";

export class ModelStore {
  // Business logic constants
  private static readonly MAX_ITEMS = 6;

  // Static methods for all database operations
  static async methodName(...): Promise<ReturnType> {
    // Implementation with business logic
  }
}
```

**Usage in API Handlers**:
```typescript
// ❌ BAD - Direct SQL queries
const user = await db.select().from(users).where(eq(users.username, username));

// ✅ GOOD - Use Store class
import { UserStore } from "@dbstore/UserStore";
const user = await UserStore.findByUsername(username);
```

### Available Stores

#### UserStore (`src/db/stores/UserStore.ts`)
Handles user authentication and management.

**Methods**:
- `findByUsername(username: string): Promise<User | null>` - Find user by username
- `findById(id: number): Promise<User | null>` - Find user by ID
- `createUser(username, hashedPassword, isAdmin): Promise<{ user: User; player: Player }>` - Create user with corresponding player (enforces 1:1 relationship)
- `verifyCredentials(username, password): Promise<User | null>` - Main authentication method
- `hashPassword(password: string): Promise<string>` - Hash password using Bun's bcrypt
- `getUserWithPlayer(userId: number): Promise<(User & { player: Player }) | null>` - Get user with joined player data
- `updatePassword(userId, newPassword): Promise<boolean>` - Update user password
- `deleteUser(userId: number): Promise<boolean>` - Delete user (cascade deletes player)
- `getAllUsers(): Promise<User[]>` - Get all users (admin function)

**Example Usage**:
```typescript
// In apiSignin.ts
import { UserStore } from "@dbstore/UserStore";

const user = await UserStore.verifyCredentials(username, password);
if (!user) {
  return { success: false, message: "Invalid credentials" };
}

// In apiSignup.ts
const hashedPassword = await UserStore.hashPassword(password);
const { user, player } = await UserStore.createUser(username, hashedPassword, false);
```

#### PlayerCardStore (`src/db/stores/PlayerCardStore.ts`)
Handles player card collection operations with business logic and deck tracking.

**Business Rules**:
- Maximum 6 unique cards per player
- **Validates card exists in master_cards before adding**
- Automatic quantity increment for existing cards
- Statistics tracking (wins, losses, highest stats)
- **Prevents removing cards currently in decks**

**Methods**:
- `addCard(playerId, cardId, quantity): Promise<{ success: boolean; message: string }>` - Add cards with master_cards validation and max 6 unique limit
- `removeCard(playerId, cardId, quantity): Promise<{ success: boolean; message: string }>` - Remove cards (checks if cards are in decks)
- `getPlayerCards(playerId): Promise<PlayerCardWithDetails[]>` - Get all cards with full details and deck usage
- `getCardQuantity(playerId, cardId): Promise<number>` - Get quantity of specific card
- `getUniqueCardCount(playerId): Promise<number>` - Count unique cards owned
- `canAddUniqueCard(playerId): Promise<boolean>` - Check if player can add more unique cards
- `getCardInDeckCount(playerId, cardId): Promise<number>` - Count how many of card are in decks
- `updateCardStats(playerId, cardId, stats): Promise<{ success: boolean; message: string }>` - Update card statistics

**Extended Interface**:
```typescript
interface PlayerCardWithDetails extends PlayerCard {
  card: MasterCard;
  inDeckCount: number; // How many of this card are currently in decks
}
```

**Example Usage**:
```typescript
import { PlayerCardStore } from "@dbstore/PlayerCardStore";

// Add card with validation
const result = await PlayerCardStore.addCard(playerId, cardId, quantity);
if (!result.success) {
  return { success: false, message: result.message }; // "Cannot add new card. Player already has maximum of 6 unique cards."
}

// Get cards with deck usage information
const cards = await PlayerCardStore.getPlayerCards(playerId);
// Returns: [{ id, playerId, cardId, numOwned, card: {...}, inDeckCount: 3 }, ...]

// Remove card (automatically checks deck usage)
const removeResult = await PlayerCardStore.removeCard(playerId, cardId, 2);
if (!removeResult.success) {
  // "Cannot remove card. 3x currently in decks (need at least 3, have 5)"
}
```

#### DeckStore (`src/db/stores/DeckStore.ts`)
Handles comprehensive deck management with validation and statistics.

**Deck Rules**:
- Maximum 3 decks per player
- Exactly 30 cards required per deck
- Maximum 4 copies of the same card
- At least 1 Digimon card required
- Cannot delete active deck
- Can only set complete/valid decks as active
- Validates card ownership before allowing in deck

**Constants**:
```typescript
export const DECK_SIZE = 30;
export const MAX_DECKS_PER_PLAYER = 3;
export const MAX_COPIES_PER_CARD = 4;
export const MIN_DIGIMON_CARDS = 1;
```

**Interfaces**:
```typescript
interface DeckStatistics {
  totalCards: number;
  digimonCount: number;
  optionCount: number;
  // Specialty (color) counts
  fireCount: number;
  iceCount: number;
  natureCount: number;
  darknessCount: number;
  rareCount: number;
  // Level (rarity) counts
  rCount: number;
  cCount: number;
  uCount: number;
  // Validity
  isValid: boolean;
  isComplete: boolean;
}

interface DeckWithDetails extends PlayerDeck {
  cards: string[];  // Array of card IDs
  stats: DeckStatistics;
}
```

**Methods**:
- `getPlayerDecks(playerId): Promise<DeckWithDetails[]>` - Get all decks with cards and statistics
- `getDeckCards(deckId): Promise<string[]>` - Get card IDs in deck (ordered by position)
- `calculateDeckStats(cardIds): Promise<DeckStatistics>` - Calculate comprehensive deck statistics
- `createDeck(playerId, name): Promise<DeckWithDetails>` - Create new deck (checks max 3 limit)
- `updateDeckCards(deckId, cardIds, playerId): Promise<DeckWithDetails>` - Update deck cards with full validation
- `validateDeckCards(cardIds, playerId): Promise<{ valid: boolean; error?: string }>` - Validate deck composition
- `renameDeck(deckId, name): Promise<PlayerDeck | null>` - Rename deck
- `deleteDeck(deckId, playerId): Promise<boolean>` - Delete deck (prevents deleting active deck)
- `setActiveDeck(playerId, deckId): Promise<boolean>` - Set active deck (must be complete/valid)

**Example Usage**:
```typescript
import { DeckStore } from "@dbstore/DeckStore";

// Create new deck
const deck = await DeckStore.createDeck(playerId, "My Fire Deck");
// Returns: { id, playerId, name, cards: [], stats: {...}, ... }

// Update deck cards with validation
try {
  const updated = await DeckStore.updateDeckCards(deckId, cardIds, playerId);
  // Validates: exactly 30 cards, max 4 copies, ownership, at least 1 Digimon
} catch (error) {
  // Error examples:
  // - "Deck must contain exactly 30 cards"
  // - "Card 001 exceeds maximum of 4 copies"
  // - "Not enough copies of card 001 (need 4, own 2)"
  // - "Deck must contain at least 1 Digimon card"
}

// Set active deck (validates completeness)
const success = await DeckStore.setActiveDeck(playerId, deckId);
// Throws error if deck is not complete or invalid

// Delete deck (prevents deleting active deck)
try {
  await DeckStore.deleteDeck(deckId, playerId);
} catch (error) {
  // "Cannot delete active deck. Set another deck as active first."
}

// Get decks with full details
const decks = await DeckStore.getPlayerDecks(playerId);
// Returns array with cards and statistics for each deck
```

### Creating New Stores

When creating a new Store class, follow these guidelines:

1. **File Location**: `src/db/stores/ModelStore.ts` (e.g., `PlayerStore.ts`, `DeckStore.ts`)
2. **Class Structure**: Static class with static methods (no instantiation needed)
3. **Business Logic**: Define constants for rules (e.g., `MAX_UNIQUE_CARDS = 6`)
4. **Return Types**: Always use proper TypeScript types, prefer `Promise<Type | null>` over throwing errors for not found
5. **Error Handling**: Throw errors for business rule violations, return null for not found
6. **Documentation**: TSDoc comments for all public methods with `@param` and `@returns`
7. **Validation**: Validate input parameters before database operations
8. **Transactions**: Use database transactions for multi-table operations (e.g., creating user + player)

**Example Store Template**:
```typescript
import { db } from "@src/db";
import { tableName } from "@src/db/schema";
import { eq } from "drizzle-orm";
import type { Model } from "@src/db/schema";

/**
 * ModelStore
 * Handles all model-related database operations with business logic
 */
export class ModelStore {
  /**
   * Business rule constant
   */
  private static readonly MAX_ITEMS = 10;

  /**
   * Method description
   *
   * @param param - Parameter description
   * @returns Return type description
   */
  static async methodName(param: string): Promise<Model | null> {
    // Business logic validation
    if (!param) {
      throw new Error("Parameter required");
    }

    // Database operation
    const result = await db
      .select()
      .from(tableName)
      .where(eq(tableName.field, param))
      .limit(1);

    return result[0] || null;
  }
}
```

