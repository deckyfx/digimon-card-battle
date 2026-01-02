# Card Animation Implementation Plan

## Overview

Implement smooth card animations for all game movements using **Framer Motion**.

## Animation Types to Implement

### Movement Animations
1. **Deck → Hand** - Card draw
2. **Hand → Trash** - Card discard
3. **Deck → Trash** - Mill/discard from deck
4. **Trash → Deck** - Recovery
5. **Hand → Active** - Play digimon
6. **Hand → DP** - Add to DP pile
7. **DP → Trash** - DP card used/destroyed
8. **Active → Trash** - Digimon destroyed
9. **Hand → Support** - Play support from hand
10. **Deck → Support** - Play support from deck
11. **Support → Trash** - Support card used

### Combat Animations
12. **Attacking** - Radial red light wave expands from attacker
13. **Get Attacked** - Radial wave gathers to target card

## Technology Choice

**Library**: Framer Motion (`framer-motion`)
- Bundle size: ~60KB gzipped (acceptable)
- Declarative React API
- Perfect for cross-hierarchy animations
- Built-in scale/rotate transitions

## Key Design Decisions

### 1. Animation Style
- ✅ **Linear movement** - Point A to Point B (no arcing)
- ✅ **Sequential execution** - One card at a time
- ✅ **Size transitions** - Smooth scaling between different zone sizes
- ✅ **Optional spinning** - 360° rotation during movement

### 2. Server Coordination Pattern
**Two-Signal Approach:**
1. **Signal 1**: `ui|cmdId|move-card|player|from|to` - Animation command
2. **Signal 2**: `ui|cmdId|set-value-msgpack|data` - Updated state

**Flow:**
```
Server sends move command → Queue animation → Wait for state update → Execute animation with new data
```

### 3. Cross-Hierarchy Solution
Use **Portal + Absolute Positioning**:
- Render animation layer in portal above all zones (`z-index: 9999`)
- Clone card and animate using screen coordinates
- Works across any DOM hierarchy level

## Architecture

### Component Structure

```
BattleArena
├── AnimationProvider (Context)
├── Game Zones (with refs)
│   ├── HandArea (ref: p1-hand-1, p1-hand-2, etc.)
│   ├── ActiveArea (ref: p1-active, p2-active)
│   ├── DeckArea (ref: p1-deck, p2-deck)
│   └── TrashArea (ref: p1-trash, p2-trash)
└── AnimationLayer (Portal to document.body)
    ├── AnimatingCard (Framer Motion)
    └── AttackWave (Framer Motion)
```

### Zone Size Reference

```typescript
const CARD_SIZES = {
  deck: { width: 80, height: 110 },    // Small
  hand: { width: 120, height: 165 },   // Medium
  active: { width: 160, height: 220 }, // Large
  support: { width: 120, height: 165 }, // Medium
  trash: { width: 80, height: 110 },   // Small
  dp: { width: 80, height: 110 },      // Small
};
```

## Implementation Steps

### Phase 1: Setup (1-2 hours)

**1.1 Install Dependencies**
```bash
bun add framer-motion
```

**1.2 Create Animation Context**
```typescript
// src/web/contexts/AnimationContext.tsx
interface MoveCommand {
  id: string;
  player: string;
  from: string;    // "deck", "hand-1", "active"
  to: string;      // "hand-2", "trash", "support"
  timestamp: number;
}

interface AnimationContextValue {
  queueMove: (command: MoveCommand) => void;
  executeQueue: (battleState: IBattleState) => void;
}

export const AnimationProvider = ({ children }) => {
  const [queue, setQueue] = useState<MoveCommand[]>([]);
  const [executing, setExecuting] = useState(false);

  // Queue management logic

  return (
    <AnimationContext.Provider value={{ queueMove, executeQueue }}>
      {children}
      <AnimationLayer />
    </AnimationContext.Provider>
  );
};
```

**1.3 Create Zone Position Hook**
```typescript
// src/web/hooks/useZonePositions.ts
export const useZonePositions = () => {
  const zones = {
    'p1-deck': useRef<HTMLDivElement>(null),
    'p1-hand-1': useRef<HTMLDivElement>(null),
    'p1-hand-2': useRef<HTMLDivElement>(null),
    'p1-hand-3': useRef<HTMLDivElement>(null),
    'p1-hand-4': useRef<HTMLDivElement>(null),
    'p1-active': useRef<HTMLDivElement>(null),
    'p1-support': useRef<HTMLDivElement>(null),
    'p1-trash': useRef<HTMLDivElement>(null),
    'p1-dp': useRef<HTMLDivElement>(null),
    // ... p2 zones
  };

  const getPosition = (player: string, zone: string) => {
    const key = `${player}-${zone}`;
    const element = zones[key]?.current;
    if (!element) return null;

    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,  // Center X
      y: rect.top + rect.height / 2,  // Center Y
      width: rect.width,
      height: rect.height,
    };
  };

  return { zones, getPosition };
};
```

### Phase 2: Animation Layer (2-3 hours)

**2.1 Create Animation Layer Component**
```typescript
// src/web/components/AnimationLayer.tsx
interface AnimatingCard {
  id: string;
  cardData: CardData;
  from: { x: number; y: number; scale: number };
  to: { x: number; y: number; scale: number };
  type: 'move' | 'attack';
}

export const AnimationLayer = () => {
  const [cards, setCards] = useState<AnimatingCard[]>([]);

  return createPortal(
    <div
      className="animation-layer"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    >
      <AnimatePresence>
        {cards.map(card => (
          <motion.div
            key={card.id}
            className="animating-card"
            style={{
              position: 'absolute',
              transform: 'translate(-50%, -50%)', // Center on coordinates
            }}
            initial={{
              x: card.from.x,
              y: card.from.y,
              scale: card.from.scale,
              rotate: 0,
            }}
            animate={{
              x: card.to.x,
              y: card.to.y,
              scale: card.to.scale,
              rotate: 360, // Optional spinning
            }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{
              duration: 0.5,
              ease: "easeInOut",
            }}
            onAnimationComplete={() => removeCard(card.id)}
          >
            <Card card={card.cardData} size="medium" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};
```

**2.2 Scale Calculation Utility**
```typescript
// src/web/utils/calculateScale.ts
const CARD_SIZES = {
  deck: { width: 80, height: 110 },
  hand: { width: 120, height: 165 },
  active: { width: 160, height: 220 },
  support: { width: 120, height: 165 },
  trash: { width: 80, height: 110 },
  dp: { width: 80, height: 110 },
};

export const calculateScale = (
  fromZone: string,
  toZone: string,
  fromWidth: number
) => {
  const fromSize = CARD_SIZES[fromZone] || { width: 120 };
  const toSize = CARD_SIZES[toZone] || { width: 120 };

  return {
    fromScale: fromWidth / fromSize.width,
    toScale: fromWidth / toSize.width,
  };
};
```

### Phase 3: Attack Wave Animation (2-3 hours)

**3.1 Create Attack Wave Component**
```typescript
// src/web/components/AttackWave.tsx
interface AttackWaveProps {
  from: { x: number; y: number };
  to: { x: number; y: number };
  onComplete: () => void;
}

export const AttackWave: React.FC<AttackWaveProps> = ({ from, to, onComplete }) => {
  return (
    <>
      {/* Expanding wave from attacker */}
      <motion.div
        className="attack-wave-expand"
        style={{
          position: 'absolute',
          left: from.x,
          top: from.y,
          width: 100,
          height: 100,
          borderRadius: '50%',
          border: '4px solid rgba(239, 68, 68, 0.9)', // Red
          transform: 'translate(-50%, -50%)',
          boxShadow: '0 0 20px rgba(239, 68, 68, 0.6)',
        }}
        initial={{ scale: 0, opacity: 1 }}
        animate={{ scale: 8, opacity: 0 }}
        transition={{
          duration: 0.6,
          ease: "easeOut"
        }}
      />

      {/* Gathering wave to target */}
      <motion.div
        className="attack-wave-gather"
        style={{
          position: 'absolute',
          left: to.x,
          top: to.y,
          width: 400,
          height: 400,
          borderRadius: '50%',
          border: '4px solid rgba(239, 68, 68, 0.9)',
          transform: 'translate(-50%, -50%)',
          boxShadow: '0 0 30px rgba(239, 68, 68, 0.8)',
        }}
        initial={{ scale: 4, opacity: 0 }}
        animate={{ scale: 0, opacity: 1 }}
        transition={{
          duration: 0.4,
          delay: 0.3,
          ease: "easeIn"
        }}
        onAnimationComplete={onComplete}
      />
    </>
  );
};
```

### Phase 4: BattleArena Integration (3-4 hours)

**4.1 Add Refs to All Zones**
```typescript
// BattleArena.tsx
const { zones, getPosition } = useZonePositions();
const { queueMove, executeQueue } = useAnimation();

return (
  <AnimationProvider>
    <div className="battle-arena">
      {/* Opponent Hand */}
      <HandArea
        zoneRefs={[
          zones['p2-hand-1'],
          zones['p2-hand-2'],
          zones['p2-hand-3'],
          zones['p2-hand-4'],
        ]}
        deckRef={zones['p2-deck']}
        trashRef={zones['p2-trash']}
        // ... other props
      />

      {/* Active Areas */}
      <ActiveArea
        player="p1"
        activeRef={zones['p1-active']}
        supportRef={zones['p1-support']}
        dpRef={zones['p1-dp']}
        // ... other props
      />

      {/* My Hand */}
      <HandArea
        zoneRefs={[
          zones['p1-hand-1'],
          zones['p1-hand-2'],
          zones['p1-hand-3'],
          zones['p1-hand-4'],
        ]}
        deckRef={zones['p1-deck']}
        trashRef={zones['p1-trash']}
        // ... other props
      />
    </div>
  </AnimationProvider>
);
```

**4.2 Handle Server Commands**
```typescript
// BattleArena.tsx - WebSocket handler
newClient.onServerCommand = (command: string) => {
  const parts = command.split("|");
  const commandType = parts[0];

  switch (commandType) {
    case "ui": {
      const subtype = parts[2];

      if (subtype === "move-card") {
        // Signal 1: Queue animation
        queueMove({
          id: parts[1],        // commandId
          player: parts[3],    // "p1" or "p2"
          from: parts[4],      // "deck", "hand-1", etc.
          to: parts[5],        // "hand-2", "active", etc.
          timestamp: Date.now(),
        });
      }
      else if (subtype === "set-value-msgpack") {
        // Signal 2: Update state and execute animations
        const state = BattleStateClient.deserialize(parts[4]);
        setBattleState(state);
        setStateVersion(v => v + 1);

        // Execute queued animations with new state
        executeQueue(state);
      }
      break;
    }

    case "attack": {
      // Trigger attack wave animation
      const commandId = parts[1];
      const attacker = parts[2]; // "p1" or "p2"
      const target = attacker === "p1" ? "p2" : "p1";

      animateAttack({
        id: commandId,
        from: getPosition(attacker, 'active'),
        to: getPosition(target, 'active'),
      });
      break;
    }
  }
};
```

### Phase 5: Animation Queue Logic (2-3 hours)

**5.1 Implement Queue Management**
```typescript
// AnimationContext.tsx - Queue logic
const queueMove = (command: MoveCommand) => {
  setQueue(prev => [...prev, command]);
};

const executeQueue = async (battleState: IBattleState) => {
  if (executing || queue.length === 0) return;

  setExecuting(true);
  const command = queue[0];

  // Get card data from new state
  const cardData = getCardDataFromState(battleState, command);

  // Get positions
  const fromPos = getPosition(command.player, parseZone(command.from));
  const toPos = getPosition(command.player, parseZone(command.to));

  if (!fromPos || !toPos) {
    console.error('Position not found:', command);
    setQueue(prev => prev.slice(1));
    setExecuting(false);
    return;
  }

  // Calculate scales
  const { fromScale, toScale } = calculateScale(
    parseZone(command.from),
    parseZone(command.to),
    fromPos.width
  );

  // Add to animation layer
  const animatingCard: AnimatingCard = {
    id: command.id,
    cardData,
    from: { ...fromPos, scale: fromScale },
    to: { ...toPos, scale: toScale },
    type: 'move',
  };

  setAnimatingCards(prev => [...prev, animatingCard]);

  // Wait for animation to complete (handled by onAnimationComplete)
};

const removeCard = (id: string) => {
  setAnimatingCards(prev => prev.filter(c => c.id !== id));
  setQueue(prev => prev.slice(1));
  setExecuting(false);
};
```

**5.2 Parse Zone Helper**
```typescript
// utils/parseZone.ts
export const parseZone = (zoneString: string): string => {
  // "hand-1" → "hand"
  // "deck" → "deck"
  // "active" → "active"
  return zoneString.split('-')[0];
};

export const parseSlot = (zoneString: string): number | undefined => {
  // "hand-1" → 1
  // "deck" → undefined
  const parts = zoneString.split('-');
  return parts[1] ? parseInt(parts[1]) : undefined;
};
```

### Phase 6: Component Updates (2-3 hours)

**6.1 Update HandArea to Accept Refs**
```typescript
// HandArea.tsx
interface HandAreaProps {
  // ... existing props
  zoneRefs: React.RefObject<HTMLDivElement>[];
  deckRef: React.RefObject<HTMLDivElement>;
  trashRef: React.RefObject<HTMLDivElement>;
}

export const HandArea: React.FC<HandAreaProps> = ({
  // ... existing props
  zoneRefs,
  deckRef,
  trashRef,
}) => {
  return (
    <div className="hand-area">
      {/* Deck */}
      <div ref={deckRef} className="deck-zone">
        {/* ... deck content */}
      </div>

      {/* Hand Slots */}
      {[1, 2, 3, 4].map((slot, index) => (
        <div key={slot} ref={zoneRefs[index]} className="hand-slot">
          <Card card={cards[slot]} />
        </div>
      ))}

      {/* Trash */}
      <div ref={trashRef} className="trash-zone">
        {/* ... trash content */}
      </div>
    </div>
  );
};
```

**6.2 Update ActiveArea to Accept Refs**
```typescript
// ActiveArea.tsx
interface ActiveAreaProps {
  // ... existing props
  activeRef: React.RefObject<HTMLDivElement>;
  supportRef: React.RefObject<HTMLDivElement>;
  dpRef: React.RefObject<HTMLDivElement>;
}

export const ActiveArea: React.FC<ActiveAreaProps> = ({
  // ... existing props
  activeRef,
  supportRef,
  dpRef,
}) => {
  return (
    <div className="active-area-compact">
      {/* Active Digimon */}
      <div ref={activeRef} className="digimon-slot">
        <Card card={activeCard} size="large" />
      </div>

      {/* Support */}
      <div ref={supportRef} className="support-slot">
        <Card card={supportCard} size="medium" />
      </div>

      {/* DP */}
      <div ref={dpRef} className="dp-stack">
        {/* ... DP content */}
      </div>
    </div>
  );
};
```

## Testing Checklist

### Movement Animations
- [ ] Deck → Hand (card draw)
- [ ] Hand → Trash (discard)
- [ ] Deck → Trash (mill)
- [ ] Trash → Deck (recovery)
- [ ] Hand → Active (play digimon)
- [ ] Hand → DP (add to DP)
- [ ] DP → Trash (DP destroyed)
- [ ] Active → Trash (digimon destroyed)
- [ ] Hand → Support (play from hand)
- [ ] Deck → Support (play from deck)
- [ ] Support → Trash (support used)

### Combat Animations
- [ ] Attack wave expansion
- [ ] Attack wave gathering
- [ ] Damage effect on target

### Edge Cases
- [ ] Size transitions correct
- [ ] Spinning animation smooth
- [ ] Multiple animations don't overlap
- [ ] Animations work across different hierarchy levels
- [ ] State updates don't break animations
- [ ] Animations complete even if component unmounts

## Performance Considerations

1. **Animation Queue**: Only one animation at a time prevents jank
2. **Portal Usage**: Minimal re-renders in main component tree
3. **GPU Acceleration**: Transform/scale/opacity use GPU
4. **Cleanup**: Remove completed animations from state immediately

## Future Enhancements

1. **Animation Speed Setting**: Let users adjust animation duration
2. **Disable Animations**: Option to turn off animations
3. **Attack Type Variations**: Different wave colors for different attack types
4. **Sound Effects**: Sync with animations
5. **Particle Effects**: Add particles during movements

## Estimated Timeline

- **Phase 1**: Setup - 1-2 hours
- **Phase 2**: Animation Layer - 2-3 hours
- **Phase 3**: Attack Waves - 2-3 hours
- **Phase 4**: Integration - 3-4 hours
- **Phase 5**: Queue Logic - 2-3 hours
- **Phase 6**: Component Updates - 2-3 hours
- **Testing & Polish**: 2-3 hours

**Total**: ~15-20 hours

## Notes

- Keep existing CSS animations for simple state changes (shake, glow, etc.)
- Framer Motion only for spatial movements
- Server already sends move commands, just need to queue them
- Animation completes BEFORE state update is visible to user
- Use `transform` instead of `left/top` for better performance

## Point of Interest: Global Signal Queue Problem

**Problem**: Server sends signals asynchronously. Next signals may arrive while animations are processing, causing chaos with simultaneous animations and premature UI updates.

**Example Scenario** (Server sends state after each move):
```
Server sends sequentially:
1. ui|cmd1|move-card|p1|deck|hand-1     ← Animation command
2. ui|cmd1|set-value-msgpack|<state1>   ← State after card 1 moved
3. ui|cmd2|move-card|p1|deck|hand-2     ← Animation command
4. ui|cmd2|set-value-msgpack|<state2>   ← State after card 2 moved
5. ui|cmd3|move-card|p1|deck|hand-3     ← Animation command
6. ui|cmd3|set-value-msgpack|<state3>   ← State after card 3 moved
7. ui|cmd4|move-card|p1|deck|hand-4     ← Animation command
8. ui|cmd4|set-value-msgpack|<state4>   ← State after card 4 moved
9. prompt|mulligan|<options>            ← UI prompt

Without proper queue:
- All 4 animations run simultaneously (chaos!)
- All state updates apply immediately (cards pop into place without animation)
- Prompt shows before animations complete (bad UX)

Expected behavior with queue:
1. Move command 1 → Animate card deck→hand-1 → State update 1 (card now in hand-1)
2. Move command 2 → Animate card deck→hand-2 → State update 2 (card now in hand-2)
3. Move command 3 → Animate card deck→hand-3 → State update 3 (card now in hand-3)
4. Move command 4 → Animate card deck→hand-4 → State update 4 (card now in hand-4)
5. THEN show mulligan prompt

Each move-state pair processed sequentially, animations complete before state applies visually.
```

**Solution**: Implement a **Global Signal Queue** that processes ALL server signals sequentially, not just animations.

---

## Global Signal Queue Architecture

### Overview

The Global Signal Queue wraps the WebSocket handler and ensures all server signals are processed in order with proper waiting for animations, state updates, and UI interactions.

### Signal Types

```typescript
// src/web/types/signals.ts
export type ServerSignal =
  | MoveSignal
  | StateSignal
  | PromptSignal
  | AttackSignal
  | InfoSignal;

interface MoveSignal {
  type: 'move';
  id: string;
  player: string;
  from: string;
  to: string;
  timestamp: number;
}

interface StateSignal {
  type: 'state';
  id: string;
  data: string; // MessagePack base64
  timestamp: number;
}

interface PromptSignal {
  type: 'prompt';
  id: string;
  promptType: 'mulligan' | 'pick' | 'attack';
  data: any;
  timestamp: number;
}

interface AttackSignal {
  type: 'attack';
  id: string;
  attacker: string;
  target: string;
  timestamp: number;
}

interface InfoSignal {
  type: 'info';
  id: string;
  message: string;
  timestamp: number;
}
```

### Queue Manager

```typescript
// src/web/contexts/SignalQueueContext.tsx
interface SignalQueueContextValue {
  enqueueSignal: (signal: ServerSignal) => void;
  getQueueLength: () => number;
  clearQueue: () => void;
}

export const SignalQueueProvider: React.FC = ({ children }) => {
  const [queue, setQueue] = useState<ServerSignal[]>([]);
  const [processing, setProcessing] = useState(false);
  const [battleState, setBattleState] = useState<IBattleState | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<any>(null);

  const { getPosition } = useZonePositions();
  const [animatingCards, setAnimatingCards] = useState<AnimatingCard[]>([]);

  // Enqueue new signal
  const enqueueSignal = useCallback((signal: ServerSignal) => {
    setQueue(prev => [...prev, signal]);

    // Start processing if not already processing
    if (!processing) {
      processNextSignal();
    }
  }, [processing]);

  // Process signals sequentially
  const processNextSignal = useCallback(async () => {
    if (queue.length === 0) {
      setProcessing(false);
      return;
    }

    setProcessing(true);
    const signal = queue[0];

    try {
      await executeSignal(signal);
    } catch (error) {
      console.error('Error processing signal:', signal, error);
    }

    // Remove processed signal
    setQueue(prev => prev.slice(1));

    // Process next signal
    setTimeout(() => processNextSignal(), 10);
  }, [queue]);

  // Execute individual signal based on type
  const executeSignal = async (signal: ServerSignal): Promise<void> => {
    console.log('[SignalQueue] Processing:', signal.type, signal.id);

    switch (signal.type) {
      case 'move': {
        await executeMoveSignal(signal);
        break;
      }

      case 'state': {
        await executeStateSignal(signal);
        break;
      }

      case 'prompt': {
        await executePromptSignal(signal);
        break;
      }

      case 'attack': {
        await executeAttackSignal(signal);
        break;
      }

      case 'info': {
        executeInfoSignal(signal);
        break;
      }
    }
  };

  // Execute move animation
  const executeMoveSignal = (signal: MoveSignal): Promise<void> => {
    return new Promise((resolve) => {
      // Get card data from current state
      const cardData = getCardDataFromState(battleState, signal);

      // Get positions
      const fromPos = getPosition(signal.player, parseZone(signal.from));
      const toPos = getPosition(signal.player, parseZone(signal.to));

      if (!fromPos || !toPos) {
        console.warn('[SignalQueue] Position not found for:', signal);
        resolve();
        return;
      }

      // Calculate scales
      const { fromScale, toScale } = calculateScale(
        parseZone(signal.from),
        parseZone(signal.to),
        fromPos.width
      );

      // Create animating card
      const animatingCard: AnimatingCard = {
        id: signal.id,
        cardData,
        from: { ...fromPos, scale: fromScale },
        to: { ...toPos, scale: toScale },
        type: 'move',
        onComplete: () => {
          // Remove from animating cards
          setAnimatingCards(prev => prev.filter(c => c.id !== signal.id));
          // Resolve promise to continue queue
          resolve();
        },
      };

      setAnimatingCards(prev => [...prev, animatingCard]);
    });
  };

  // Execute state update
  const executeStateSignal = (signal: StateSignal): Promise<void> => {
    return new Promise((resolve) => {
      // Deserialize MessagePack state
      const newState = BattleStateClient.deserialize(signal.data);

      // Update battle state
      setBattleState(newState);

      // Wait a frame for React to render
      requestAnimationFrame(() => {
        console.log('[SignalQueue] State updated');
        resolve();
      });
    });
  };

  // Execute prompt (wait for user interaction)
  const executePromptSignal = (signal: PromptSignal): Promise<void> => {
    return new Promise((resolve) => {
      console.log('[SignalQueue] Showing prompt:', signal.promptType);

      // Set prompt state (will show UI)
      setCurrentPrompt({
        ...signal,
        onRespond: () => {
          // User responded, clear prompt and continue
          setCurrentPrompt(null);
          resolve();
        },
      });
    });
  };

  // Execute attack animation
  const executeAttackSignal = (signal: AttackSignal): Promise<void> => {
    return new Promise((resolve) => {
      const fromPos = getPosition(signal.attacker, 'active');
      const toPos = getPosition(signal.target, 'active');

      if (!fromPos || !toPos) {
        resolve();
        return;
      }

      // Add attack wave animation
      setAnimatingCards(prev => [...prev, {
        id: signal.id,
        type: 'attack',
        from: fromPos,
        to: toPos,
        onComplete: () => {
          setAnimatingCards(prev => prev.filter(c => c.id !== signal.id));
          resolve();
        },
      }]);
    });
  };

  // Execute info message (non-blocking)
  const executeInfoSignal = (signal: InfoSignal): void => {
    console.log('[SignalQueue] Info:', signal.message);
    // Could show toast notification here
  };

  return (
    <SignalQueueContext.Provider value={{ enqueueSignal, getQueueLength, clearQueue }}>
      {children}
      <AnimationLayer animatingCards={animatingCards} />
      {currentPrompt && <PromptUI prompt={currentPrompt} />}
    </SignalQueueContext.Provider>
  );
};
```

### WebSocket Integration

```typescript
// BattleArena.tsx - WebSocket handler
newClient.onServerCommand = (command: string) => {
  const { enqueueSignal } = useSignalQueue();
  const parts = command.split("|");
  const commandType = parts[0];

  // Parse and enqueue signal instead of executing directly
  let signal: ServerSignal | null = null;

  switch (commandType) {
    case "ui": {
      const cmdId = parts[1];
      const subtype = parts[2];

      if (subtype === "move-card") {
        signal = {
          type: 'move',
          id: cmdId,
          player: parts[3],
          from: parts[4],
          to: parts[5],
          timestamp: Date.now(),
        };
      }
      else if (subtype === "set-value-msgpack") {
        signal = {
          type: 'state',
          id: cmdId,
          data: parts[4], // MessagePack base64
          timestamp: Date.now(),
        };
      }
      break;
    }

    case "attack": {
      signal = {
        type: 'attack',
        id: parts[1],
        attacker: parts[2],
        target: parts[2] === 'p1' ? 'p2' : 'p1',
        timestamp: Date.now(),
      };
      break;
    }

    case "prompt": {
      signal = {
        type: 'prompt',
        id: parts[1],
        promptType: parts[2] as any,
        data: JSON.parse(parts[3] || '{}'),
        timestamp: Date.now(),
      };
      break;
    }

    case "info": {
      signal = {
        type: 'info',
        id: parts[1],
        message: parts[2],
        timestamp: Date.now(),
      };
      break;
    }
  }

  // Enqueue signal for sequential processing
  if (signal) {
    enqueueSignal(signal);
  }
};
```

### Updated AnimationLayer

```typescript
// src/web/components/AnimationLayer.tsx
interface AnimatingCard {
  id: string;
  type: 'move' | 'attack';
  cardData?: CardData; // Only for move type
  from: { x: number; y: number; scale?: number };
  to: { x: number; y: number; scale?: number };
  onComplete: () => void;
}

interface AnimationLayerProps {
  animatingCards: AnimatingCard[];
}

export const AnimationLayer: React.FC<AnimationLayerProps> = ({ animatingCards }) => {
  return createPortal(
    <div className="animation-layer" style={{ /* ... */ }}>
      <AnimatePresence>
        {animatingCards.map(card => {
          if (card.type === 'move') {
            return (
              <motion.div
                key={card.id}
                className="animating-card"
                initial={{
                  x: card.from.x,
                  y: card.from.y,
                  scale: card.from.scale || 1,
                  rotate: 0,
                }}
                animate={{
                  x: card.to.x,
                  y: card.to.y,
                  scale: card.to.scale || 1,
                  rotate: 360,
                }}
                exit={{ opacity: 0, scale: 0 }}
                transition={{ duration: 0.5, ease: "easeInOut" }}
                onAnimationComplete={card.onComplete}
              >
                <Card card={card.cardData} size="medium" />
              </motion.div>
            );
          } else if (card.type === 'attack') {
            return (
              <AttackWave
                key={card.id}
                from={card.from}
                to={card.to}
                onComplete={card.onComplete}
              />
            );
          }
          return null;
        })}
      </AnimatePresence>
    </div>,
    document.body
  );
};
```

### Benefits of Global Signal Queue

1. **Sequential Processing**: All signals processed one at a time, no simultaneous chaos
2. **Animation Completion**: Prompts wait for animations to complete
3. **State Consistency**: State updates happen at the right time
4. **User Experience**: Smooth visual flow from animations → state → prompts
5. **Debugging**: Clear signal queue visibility and logging
6. **Error Handling**: Graceful handling of signal processing errors

### Queue Visualization (Dev Tools)

```typescript
// Optional: Add queue visualization for debugging
const QueueDebugger: React.FC = () => {
  const { queue, processing } = useSignalQueue();

  if (process.env.NODE_ENV !== 'development') return null;

  return (
    <div style={{ position: 'fixed', bottom: 10, right: 10, background: 'rgba(0,0,0,0.8)', color: 'white', padding: 10, fontSize: 12 }}>
      <div>Queue Length: {queue.length}</div>
      <div>Processing: {processing ? 'Yes' : 'No'}</div>
      <div>Signals:</div>
      {queue.slice(0, 5).map((signal, i) => (
        <div key={i}>
          {i + 1}. {signal.type} - {signal.id}
        </div>
      ))}
    </div>
  );
};
```

### Updated Implementation Timeline

- **Phase 1**: Setup - 1-2 hours
- **Phase 2**: Animation Layer - 2-3 hours
- **Phase 3**: Attack Waves - 2-3 hours
- **Phase 4**: Integration - 3-4 hours
- **Phase 5**: **Global Signal Queue** - **4-5 hours** ← EXPANDED
- **Phase 6**: Component Updates - 2-3 hours
- **Testing & Polish**: 3-4 hours

**Total**: ~18-24 hours