# Server-Client Card Data Flow Documentation

## Overview

This document defines the **single source of truth** pattern for card data management, position tracking, and animation coordination between server and client during battle gameplay.

## Core Principles

### 1. Server as Source of Truth
- **Server owns**: Game state, card positions, stat calculations, business logic, validation
- **Server never**: Handles UI, animations, or visual rendering
- **Server sends**: State changes, calculated data, movement permissions

### 2. Client as Presentation Layer
- **Client owns**: Animations, visual effects, UI display, user interactions
- **Client never**: Makes game state decisions, validates moves, or calculates stats
- **Client sends**: User input, action requests, confirmations

### 3. Communication Pattern
```
User Action → Client validates UI → Send request to Server
                                         ↓
                                    Server validates game rules
                                         ↓
                                    Server calculates new state
                                         ↓
                                    Server sends state update
                                         ↓
Client receives update → Animate transition → Update display
```

---

## Card Position Management

### Server-Side Position Tracking

**Data Structure**:
```typescript
class InBattleCard {
  uniqueId: string;        // Unique identifier (never changes)
  number: string;          // Card ID from master_cards
  position: CardPosition;  // Current position (SERVER controls this)
  owner: CardOwner;        // "me" or "opponent" (never changes)

  // Stats (can be modified by game effects)
  hp: number;
  dpr: number;
  // ... other stats

  moveTo(newPosition: CardPosition): { success: boolean; error?: string }
}
```

**Position Update Rules**:
- Server MUST validate all position changes
- Server MUST call `moveTo()` to update position
- Server MUST only update position after user confirmation (for tentative moves)
- Server MUST send position update messages to BOTH players

**Valid Position Transitions** (enforced by `moveTo()`):
```
deck → hand, trash
hand → active, dp, support, trash
active → dp, trash
dp → trash
support → trash
trash → (cannot move)
```

### Client-Side Position Tracking

**Data Structure**:
```typescript
interface CardData extends InBattleCardType {
  cardObject?: Card;  // Phaser visual object
  // Inherits: position, uniqueId, owner, stats
}
```

**Position Update Rules**:
- Client MUST receive position from server messages
- Client MUST update position immediately when server confirms
- Client MUST animate position changes smoothly
- Client MUST handle tentative moves (show animation before server confirmation)

---

## Message Flow Patterns

### Pattern 1: Immediate State Update (Draw Card)

**Use Case**: Card drawn from deck to hand (no confirmation needed)

**Server Flow**:
```typescript
// 1. Update state
const drawResult = gameState.cards.drawCard(handSlot);
if (!drawResult.success) return;

// 2. Send state update to both players
this.sendToPlayer(playerId, {
  type: "card_drawn",
  playerId: playerId,
  cardUniqueId: drawResult.card.uniqueId,
  handSlot: handSlot
});
```

**Client Flow**:
```typescript
// 1. Receive message
onCardDrawn: (data: CardDrawnMessage) => {
  this.battleBoard.queueCardDraw(data);
}

// 2. Queue animation
queueCardDraw(data: CardDrawnMessage): void {
  this.animationQueue.push({
    type: "card_drawn",
    data: { playerId: data.playerId, cardUniqueId: data.cardUniqueId, handSlot: data.handSlot }
  });
}

// 3. Process animation when ready
processCardDrawnAnimation(data: CardDrawnData): void {
  const card = this.playersCards.getCard(owner, "deck");
  const targetPosition = `hand-${data.handSlot}` as CardPosition;

  // Update position immediately
  card.position = targetPosition;

  // Animate transition
  card.cardObject.transition({ x, y }, 500);
}
```

**Key Points**:
- Server updates position BEFORE sending message
- Client receives card already in new position
- Client animates visual transition
- No confirmation needed

---

### Pattern 2: Tentative Move with Confirmation (Active Digimon Selection)

**Use Case**: Player selects active digimon, needs to confirm before finalizing

**Server Flow**:
```typescript
// Phase 1: User selects card
async handleActiveDigimonSelection(handSlot: number): Promise<void> {
  const handPosition = `hand-${handSlot - 1}` as CardPosition;
  const selectedCard = gameState.cards.getCard(handPosition);

  // 1. Apply stat modifications (penalties, buffs, etc.)
  selectedCard.hp = Math.floor(selectedCard.hp * penaltyMultiplier);
  // ... apply other penalties

  // 2. Send signal BEFORE moving card (card stays in hand on server)
  this.sendToPlayer(playerId, {
    type: "set_digimon",
    handPosition: handSlot,
    cardUniqueId: selectedCard.uniqueId,
    cardData: selectedCard,  // Contains modified stats, position still "hand-X"
    penaltyFlag: penaltyFlag
  });

  // 3. Notify opponent (tentative move)
  this.sendToPlayer(opponentId, {
    type: "card_moved",
    playerId: playerId,
    cardUniqueId: selectedCard.uniqueId,
    fromPosition: handPosition,
    toPosition: "active-0"
  });

  // 4. Store state for confirmation
  this.preparationConfirmationPending = true;
  this.preparationConfirmationCard = selectedCard;
  this.preparationConfirmationHandSlot = handSlot;
}

// Phase 2: User confirms or declines
async handlePreparationResponse(endPreparation: boolean): Promise<void> {
  if (endPreparation) {
    // CONFIRMATION: Finalize the move
    const handPosition = `hand-${handSlot - 1}` as CardPosition;
    const card = gameState.cards.getCard(handPosition);

    // Move card from hand to active (now finalize on server)
    card.moveTo("active-0");

    // Proceed to next phase
  } else {
    // DECLINE: Reset stats, retry
    const handPosition = `hand-${handSlot - 1}` as CardPosition;
    const card = gameState.cards.getCard(handPosition);

    // Reset card stats to base values (removes penalties)
    await this.resetCardStats(card, playerKey);

    // Retry selection phase
    await this.phaseSelectActiveDigimon();
  }
}
```

**Client Flow**:
```typescript
// Phase 1: Receive set_digimon signal
async handleSetDigimon(data: SetDigimonMessage): Promise<void> {
  const handPosition = `hand-${data.handPosition - 1}` as CardPosition;
  const card = this.playersCards.getCard("me", handPosition);

  // 1. Update card stats with server's calculated values
  Object.assign(card, {
    ...data.cardData,  // Includes modified stats, position still "hand-X"
    isDigimon: data.cardData.type !== "option",
    isOption: data.cardData.type === "option"
  });

  card.cardObject.setCardData(card);

  // 2. Animate move from hand to active (tentative)
  this.moveHandToActive("me", handPosition);

  // 3. Show confirmation dialog after animation completes
  this.scene.time.delayedCall(1000, () => {
    const dialogOptions: DialogOption[] = [
      {
        text: "Yes",
        callback: () => {
          // Confirm: card stays in active, server finalizes
          battleWS.sendPreparationResponse(true);
        }
      },
      {
        text: "No",
        callback: () => {
          // Decline: animate card back to hand
          const activePosition = "active-0"; // Find where card ended up
          this.moveActiveToHand("me", activePosition, handPosition);

          // Server will reset stats and retry
          battleWS.sendPreparationResponse(false);
        }
      }
    ];

    new Dialog9Patch(this.scene, ..., dialogOptions).show();
  });
}
```

**Timeline**:
```
Server State:        [hand-2]  →  [hand-2]  →  [active-0]  OR  [hand-2]
                                       ↓             ↓                ↓
Server Sends:        set_digimon   (waiting)   (confirmed)    (declined)
                                       ↓             ↓                ↓
Client State:        [hand-2]  →  [active-0] → [active-0]  OR  [hand-2]
                                       ↓             ↓                ↓
Client Animation:    (none)    →  hand→active  (stays)      OR  active→hand
                                       ↓             ↓                ↓
User Action:         (click)   →  (dialog)   →  (Yes/No)        (retry)
```

**Key Points**:
- Server modifies stats but DOESN'T move card yet
- Client animates tentative move immediately
- Server and client are temporarily out of sync (intentional)
- On confirmation: Server finalizes position, client already there
- On decline: Server resets stats, client animates back

---

### Pattern 3: Opponent Card Movement (Observer Pattern)

**Use Case**: Display opponent's card movements

**Server Flow**:
```typescript
// After finalizing any card movement
this.sendToPlayer(opponentId, {
  type: "card_moved",
  playerId: activePlayerId,
  cardUniqueId: card.uniqueId,
  fromPosition: oldPosition,
  toPosition: newPosition
});
```

**Client Flow**:
```typescript
handleOpponentCardMoved(data: CardMovedMessage): void {
  const owner = this.getOwnerFromPlayerId(data.playerId);
  const card = this.findCardByUniqueId(owner, data.cardUniqueId);

  if (!card) return;

  // Update position immediately
  const oldPosition = card.position;
  card.position = data.toPosition;

  // Animate transition
  if (data.fromPosition.startsWith("hand-") && data.toPosition.startsWith("active-")) {
    this.moveHandToActive(owner, data.fromPosition);
  } else if (data.fromPosition.startsWith("active-") && data.toPosition.startsWith("hand-")) {
    this.moveActiveToHand(owner, data.fromPosition, data.toPosition);
  }
  // ... other movement types
}
```

**Key Points**:
- Server sends finalized movements only
- Client updates position and animates
- No user confirmation needed for opponent moves

---

## Stat Modification Management

### Server-Side Stat Modifications

**Modification Sources**:
1. **Base Stats**: From `master_cards` database
2. **Partner Corrections**: From `PlayerPartnerWithDetails.calculatedStats`
3. **Temporary Buffs/Debuffs**: Penalties, battle effects, X-effects
4. **Permanent Modifications**: Level up, training, equipment

**Reset Pattern**:
```typescript
/**
 * Reset card stats to base values from database
 * Used when: card is discarded, effect expires, player cancels action
 */
private async resetCardStats(
  card: InBattleCardType,
  playerKey: typeof P1 | typeof P2
): Promise<boolean> {
  // 1. Reload base card from database
  const baseCard = await MasterCardStore.findByNumber(card.number);
  if (!baseCard) return false;

  // 2. Get player's partner data
  const playerData = this.getPlayerByKey(playerKey);
  const partner = playerData.partner;

  // 3. Apply partner corrections if applicable
  if (partner && (partner.cardId === baseCard.number || partner.activeArmor === baseCard.number)) {
    // This is a partner - apply calculatedStats
    card.hp = partner.calculatedStats.hp;
    card.dpr = partner.calculatedStats.dpr;
    card.dpb = partner.calculatedStats.dpb;
    card.cPow = partner.calculatedStats.cPow;
    card.tPow = partner.calculatedStats.tPow;
    card.xPow = partner.calculatedStats.xPow;
    card.xEffect = partner.calculatedStats.xEffect;
    card.xEffectSpeed = partner.calculatedStats.xEffectSpeed;
    card.support = partner.calculatedStats.support;
    card.supportSpeed = partner.calculatedStats.supportSpeed;
  } else {
    // Not a partner - restore base stats
    card.hp = baseCard.hp;
    card.dpr = baseCard.dpr;
    card.dpb = baseCard.dpb;
    card.cPow = baseCard.cPow;
    card.tPow = baseCard.tPow;
    card.xPow = baseCard.xPow;
  }

  return true;
}
```

**When to Reset Stats**:
- Player cancels tentative action
- Card is discarded from hand/active
- Temporary effect expires
- Battle phase ends

### Client-Side Stat Display

**Display Rules**:
- Client MUST display stats from server messages
- Client MUST NOT calculate or modify stats
- Client MUST update display when receiving new cardData
- Client MUST animate stat changes (HP counting, damage flash)

**Update Pattern**:
```typescript
// Update card object with new stats from server
card.cardObject.setCardData(card);

// Animate HP change
this.animateHPChange(card, oldHP, newHP);
```

---

## Animation Queue System

### Animation Coordination

**Purpose**: Ensure animations play in correct sequence without overlapping

**Queue Structure**:
```typescript
interface AnimationEvent {
  type: "card_drawn" | "card_discarded" | "card_moved" | "stat_changed";
  data: any;
}

class BattleBoard {
  private animationQueue: AnimationEvent[] = [];
  private isProcessingAnimation: boolean = false;

  queueAnimation(event: AnimationEvent): void {
    this.animationQueue.push(event);
    this.processNextAnimation();
  }

  private async processNextAnimation(): Promise<void> {
    if (this.isProcessingAnimation || this.animationQueue.length === 0) return;

    this.isProcessingAnimation = true;
    const event = this.animationQueue.shift()!;

    await this.executeAnimation(event);

    this.isProcessingAnimation = false;
    this.processNextAnimation(); // Process next in queue
  }
}
```

**Animation Lifecycle**:
1. Receive server message
2. Queue animation event
3. Wait for previous animations to complete
4. Execute animation
5. Update display
6. Process next queued animation

---

## Phase-Specific Patterns

### Mulligan Phase

**Flow**:
```
Server: drawCard() → card.moveTo("hand-X") → send card_drawn
Client: animate deck→hand
Server: send mulligan_prompt
Client: show dialog
User: clicks "Redraw" or "Keep"
Client: send mulligan_response
Server (if redraw): card.moveTo("trash") → drawCard() → send card_discarded + card_drawn
Client: animate hand→trash, deck→hand
```

**Key Points**:
- Immediate position updates (no confirmation)
- Sequential animations via queue
- Stats unchanged

### Active Digimon Selection Phase

**Flow** (documented in Pattern 2 above):
```
User: selects card
Client: send active_digimon_selected
Server: apply penalties → send set_digimon (card stays in hand)
Client: animate hand→active, show dialog
User: clicks "Yes" or "No"
Client: send preparation_response
Server (if Yes): card.moveTo("active-0") → next phase
Server (if No): resetCardStats() → retry phase
Client (if No): animate active→hand
```

**Key Points**:
- Tentative move pattern
- Stat modifications before animation
- Confirmation required
- Reset on decline

### Digivolve Phase (Future)

**Recommended Flow**:
```
User: selects digivolve card from hand
Client: send digivolve_request
Server: validate → apply stat changes → send digivolve_signal (card stays in hand)
Client: animate hand→active (stack on existing), show confirmation
User: confirms
Client: send digivolve_confirm
Server: card.moveTo("active-0") → update stacked state
```

**Considerations**:
- Multiple cards in same active slot (stacking)
- Stat inheritance from base digimon
- Evolution requirements validation

### Attack Phase (Future)

**Recommended Flow**:
```
User: selects attack type
Client: send attack_request
Server: validate → calculate damage → send attack_signal
Client: animate attack → show damage → update HP
Server: card.moveTo("dp") or card.moveTo("trash") based on HP
Client: animate active→dp or active→trash
```

**Considerations**:
- Damage calculation server-side only
- HP updates immediate
- Card removal after HP reaches 0

---

## Error Handling

### Server-Side Error Handling

**Validation Failures**:
```typescript
// Invalid move
if (!selectedCard) {
  console.error(`❌ No card in hand slot ${handSlot}`);
  this.sendToPlayer(playerId, {
    type: "error",
    message: "Invalid card selection"
  });
  return;
}

// Business rule violation
if (selectedCard.type !== "digimon") {
  console.error(`❌ Selected card is not a Digimon`);
  this.sendToPlayer(playerId, {
    type: "error",
    message: "Can only select Digimon cards"
  });
  return;
}
```

**State Inconsistency**:
```typescript
// Card not found
const moveResult = card.moveTo(newPosition);
if (!moveResult.success) {
  console.error(`❌ Failed to move card: ${moveResult.error}`);
  // Rollback state changes
  await this.resetCardStats(card, playerKey);
  return;
}
```

### Client-Side Error Handling

**Server Error Messages**:
```typescript
onError: (message: string) => {
  // Show error toast/notification
  this.showErrorNotification(message);

  // Emit event for React to handle
  EventBus.emit('battle:error', { message });
}
```

**Animation Failures**:
```typescript
try {
  card.cardObject.transition({ x, y }, duration);
} catch (error) {
  console.error('Animation failed:', error);
  // Fallback: instant position update
  card.cardObject.setPosition(x, y);
}
```

---

## Testing Guidelines

### Server-Side Testing

**Position Validation**:
```typescript
// Test valid moves
expect(card.moveTo("active-0")).toEqual({ success: true });

// Test invalid moves
expect(card.moveTo("deck")).toEqual({
  success: false,
  error: "Cannot move from hand to deck"
});
```

**Stat Reset**:
```typescript
// Apply penalty
card.hp = 500;

// Reset
await resetCardStats(card, P1);

// Verify restored
expect(card.hp).toBe(1000); // Base HP
```

### Client-Side Testing

**Animation Queue**:
```typescript
// Queue multiple animations
battleBoard.queueCardDraw({ ... });
battleBoard.queueCardDraw({ ... });

// Verify sequential execution
expect(animationQueue.length).toBe(2);
await processAllAnimations();
expect(animationQueue.length).toBe(0);
```

**Position Sync**:
```typescript
// Send position update
handleSetDigimon({ cardData: { position: "hand-0", ... } });

// Verify client updated
expect(card.position).toBe("active-0"); // After animation
```

---

## Summary Checklist

### For Every New Phase Implementation

**Server**:
- [ ] Validate user input and game state
- [ ] Calculate stat modifications
- [ ] Decide: immediate update or tentative?
- [ ] Update card position (or wait for confirmation)
- [ ] Send typed message to both players
- [ ] Handle confirmation/cancellation if needed
- [ ] Reset stats on cancellation

**Client**:
- [ ] Add message type to WebSocket schema
- [ ] Add handler in BattleWebSocket
- [ ] Queue animation in BattleBoard
- [ ] Update card position from server data
- [ ] Animate visual transition smoothly
- [ ] Show confirmation dialog if needed
- [ ] Send user response to server

**Communication**:
- [ ] Use typed messages from schema
- [ ] Include all necessary data (uniqueId, positions, stats)
- [ ] Send to correct players (turn player, opponent, or both)
- [ ] Handle network delays gracefully
- [ ] Test with slow network simulation

---

## Best Practices

1. **Never Trust Client Data**: Always validate on server
2. **Single Source of Truth**: Server owns state, client owns presentation
3. **Immediate Feedback**: Client shows tentative animations before server confirms
4. **Graceful Degradation**: Handle missing data, network errors, timeouts
5. **Type Safety**: Use typed messages from WebSocket schema
6. **Animation Queue**: Prevent overlapping animations
7. **Stat Reset**: Always reload from database when resetting stats
8. **Position Sync**: Server position MUST match client position after confirmation
9. **Error Messages**: Clear, actionable errors for users
10. **Logging**: Comprehensive server logs for debugging

---

## Future Considerations

### Planned Features

1. **Undo/Redo System**: Store action history for rollback
2. **Replay System**: Record all messages for battle replay
3. **Spectator Mode**: Stream state updates to observers
4. **Battle AI**: Computer opponent following same message protocol
5. **Network Optimization**: Delta updates instead of full card data
6. **Animation Customization**: User preferences for animation speed

### Performance Optimization

1. **Message Batching**: Combine multiple position updates into one message
2. **Lazy Loading**: Load card assets on demand
3. **Animation Pooling**: Reuse Phaser objects for animations
4. **State Compression**: Send only changed fields
5. **Client Prediction**: Predict server response for instant feedback

---

## Conclusion

This pattern ensures:
- **Consistency**: Server and client eventually sync
- **Flexibility**: Supports tentative moves with confirmation
- **Maintainability**: Clear separation of concerns
- **Extensibility**: Easy to add new phases following same pattern
- **Reliability**: Server validation prevents cheating
- **User Experience**: Smooth animations with immediate feedback

Follow these patterns for all future phase implementations to maintain robust, bug-free battle gameplay.
