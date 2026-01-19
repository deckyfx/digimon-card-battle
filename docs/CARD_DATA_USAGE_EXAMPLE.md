# Card Data Usage Example

## Data Flow: Server → Client

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      Server Side                             │
├─────────────────────────────────────────────────────────────┤
│  SQLite Database (master_cards table)                        │
│         ↓                                                     │
│  Drizzle ORM → MasterCards.ts (Card type)                   │
│         ↓                                                     │
│  /api/cards/ endpoint → Returns all cards as JSON           │
└─────────────────────────────────────────────────────────────┘
                        ↓ HTTP GET /api/cards/
┌─────────────────────────────────────────────────────────────┐
│                      Client Side                             │
├─────────────────────────────────────────────────────────────┤
│  cardData.load() → Fetches all cards once                   │
│         ↓                                                     │
│  Stores in Map<cardId, Card> for O(1) lookup                │
│         ↓                                                     │
│  cardData.getCard(cardId) → Returns full card data          │
└─────────────────────────────────────────────────────────────┘
```

### What gets transferred?

**One-time transfer on app initialization:**
- All 301 cards with full data (~100-200KB gzipped)
- Includes: name, HP, attacks, effects, specialty, images, etc.
- Cached in browser memory for the entire session

**During gameplay (WebSocket messages):**
- Server sends: `{ cardId: "042" }` (just 3 bytes per card!)
- Client looks up full card data locally: `cardData.getCard("042")`
- No need to send 50+ fields per card over the network

## Usage Examples

### Example 1: Basic Card Lookup in BattleBoard

```typescript
// In BattleBoardScene.ts
import { cardData, type Card } from "../loaders/cardData";

class BattleBoardScene extends Phaser.Scene {

  displayCard(cardId: string, x: number, y: number) {
    // Get full card data from just the ID
    const card = cardData.getCard(cardId);

    if (!card) {
      console.error(`Card ${cardId} not found`);
      return;
    }

    // Now you have access to all card properties
    console.log(`Displaying: ${card.name}`);
    console.log(`  HP: ${card.hp}`);
    console.log(`  Specialty: ${card.specialty}`);
    console.log(`  Circle Attack: ${card.cAttack} (${card.cPow})`);

    // Create card visual
    this.createCardSprite(x, y, card);
  }

  createCardSprite(x: number, y: number, card: Card) {
    // Use card data to configure the visual
    const sprite = this.add.image(x, y, `assets/cards/${card.number}.png`);

    // Add HP text overlay
    const hpText = this.add.text(x, y - 50, `HP: ${card.hp}`, {
      fontSize: '16px',
      color: '#ffffff'
    });

    // Show specialty icon based on card.specialty
    const specialtyIcon = this.add.image(x + 40, y, `assets/icons/icon-${card.specialty}.svg`);

    return { sprite, hpText, specialtyIcon };
  }
}
```

### Example 2: Server Sends Minimal Data

```typescript
// Server-side WebSocket message (BattleServer.ts)
{
  type: "card_played",
  playerId: "player1",
  cardId: "042",  // ← Only send the ID!
  position: "active"
}

// Client-side handler (BattleBoardScene.ts)
handleCardPlayed(message: CardPlayedMessage) {
  // Look up full card data locally
  const card = cardData.getCard(message.cardId);

  if (card) {
    // Display card with all its data
    this.displayCard(card, message.position);

    // Show effect text from card data
    if (card.xEffect) {
      this.showEffectText(card.xEffect);
    }
  }
}
```

### Example 3: Building a Hand of Cards

```typescript
// Server sends just IDs
interface HandState {
  cards: string[];  // ["001", "015", "042", "103", "204"]
}

// Client builds full hand
class Hand {
  displayHand(handState: HandState) {
    const cards = cardData.getCards(handState.cards);

    cards.forEach((card, index) => {
      const x = 100 + (index * 120);
      const y = 600;

      this.createCardInHand(card, x, y);
    });
  }

  createCardInHand(card: Card, x: number, y: number) {
    // Full card data available
    console.log(`Card ${card.number}: ${card.name}`);
    console.log(`  Type: ${card.type}`);
    console.log(`  Level: ${card.level}`);

    // Render based on card data
    // ...
  }
}
```

### Example 4: Filtering Cards by Specialty

```typescript
// Get all Fire cards for display
const fireCards = cardData.getCardsBySpecialty("fire");
console.log(`Found ${fireCards.length} Fire cards`);

// Get all Digimon cards
const digimonCards = cardData.getCardsByType("digimon");

// Get all Rookie level cards
const rookieCards = cardData.getCardsByLevel("R");

// Search for cards by name
const agumonCards = cardData.searchByName("agumon");
```

### Example 5: Using in Debug Panel

```typescript
// In BattleBoardDebugPanel.tsx
import { cardData } from "../loaders/cardData";

function CardSelector() {
  const [selectedCard, setSelectedCard] = useState<string>("001");

  const handleCardChange = (cardId: string) => {
    setSelectedCard(cardId);

    // Get card data
    const card = cardData.getCard(cardId);
    if (card) {
      console.log(`Selected: ${card.name}`);

      // Send to board
      BattleBoardEventBus.emit("board:setPlayerHand", {
        index: 0,
        cardId: cardId
      });
    }
  };

  return (
    <select value={selectedCard} onChange={(e) => handleCardChange(e.target.value)}>
      {cardData.getAllCards().map(card => (
        <option key={card.number} value={card.number}>
          {card.number} - {card.name} ({card.specialty})
        </option>
      ))}
    </select>
  );
}
```

## Performance Benefits

### Network Traffic Comparison

**Without card data caching:**
```
Every card transfer: ~2KB per card
10 cards in hand: 20KB
30 cards in deck: 60KB
Opponent's cards: another 90KB
Total per game: ~200KB+ continuous traffic
```

**With card data caching:**
```
Initial load: 150KB (once, gzipped)
Every card transfer: 3 bytes (just ID)
10 cards in hand: 30 bytes
30 cards in deck: 90 bytes
Opponent's cards: 120 bytes
Total per game: ~150KB initial + <1KB during game
```

### Lookup Performance

- **O(1)** card lookup by ID using Map
- No network latency during gameplay
- All card data available instantly
- Supports offline gameplay after initial load

## Implementation Checklist

✅ Created `cardData.ts` loader
✅ Added API endpoint `/api/cards/`
✅ Integrated into App.tsx with loading state
✅ Singleton pattern for efficient memory usage
✅ Type-safe Card interface matching server

**Next steps:**
1. Use `cardData.getCard(id)` in BattleBoard when receiving card IDs
2. Update WebSocket message types to send only card IDs
3. Add card selection dropdown in debug panel using `cardData.getAllCards()`
4. Display card details in UI using full card data

## Testing

```typescript
// In browser console after app loads:
import { cardData } from './loaders/cardData';

// Check if loaded
console.log(cardData.isLoaded()); // true

// Get specific card
const agumon = cardData.getCard("001");
console.log(agumon?.name); // "Agumon"

// Get all Fire cards
const fireCards = cardData.getCardsBySpecialty("fire");
console.log(`Fire cards: ${fireCards.length}`);
```
