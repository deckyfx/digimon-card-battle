# Effect Scripting System

A JavaScript-based scripting system for Digimon card effects and support effects.

## Quick Start

### Test Existing Examples
Run pre-built test cases with various effect types:
```bash
bun run test:effect
```

### Test Your Own Effect
Edit `test-custom-effect.ts` and run:
```bash
bun run test:custom-effect
```

## How It Works

Effects are written in plain JavaScript with access to special context objects:

### Available Context

```javascript
// Own player context
own.hp              // Current HP (read/write)
own.c_power         // Circle attack power (read/write)
own.t_power         // Triangle attack power (read/write)
own.x_power         // Cross attack power (read/write)
own.selected_attack // Selected attack: "c" | "t" | "x" | null (read/write)
own.specialty       // Digimon specialty (read/write)
own.level           // Digimon level (read/write)
own.dp_count        // DP card count (read-only)
own.dp_total        // Total DP value (read-only)
own.hand_count      // Cards in hand (read-only)
own.deck_count      // Cards in deck (read-only)
own.trash_count     // Cards in trash (read-only)
own.is_countering   // Counter flags array: ["c", "t", "x"] (read/write)
own.is_first_attack // First attack flag (read/write)
own.is_crashing     // Crash flag (read/write)
own.is_reviving     // 0 = not reviving, >0 = HP to revive with (read/write)
own.is_absorbing    // Eat-up HP flag (read/write)
own.jamming         // Jamming - voids opponent's support (read/write)
own.support_voided  // Support effect voided (read/write)
own.option_voided   // Option effect voided (read/write)

// Opponent player context (same properties)
opponent.hp
opponent.c_power
// ... etc
```

## Example Scripts

### Simple Counter Effect
```javascript
// Garurumon #046: "○ Counter"
own.is_countering.push("c");

// △ Counter
own.is_countering.push("t");

// ✕ Counter
own.is_countering.push("x");
```

### Force Opponent Attack
```javascript
// Garurumon #046 Support: "Opponent uses ○"
opponent.selected_attack = "c";
```

### Conditional Multiplier
```javascript
// WarGreymon #002: "Ice Foe x3"
if (opponent.specialty === "Ice") {
  own.x_power = own.x_power * 3;
}
```

### Hand-Based Boost
```javascript
// WarGreymon #002 Support: "Add number of Cards in Hand x100 to own Attack Power"
const bonus = own.hand_count * 100;
own.c_power += bonus;
own.t_power += bonus;
own.x_power += bonus;
```

### Effect Voiding
```javascript
// X Effect: "Jamming" - Voids opponent's support
own.jamming = true;

// Support: "Opponent's Support Effect is voided"
opponent.support_voided = true;

// Support: "Opponent's Support and Option Effects are voided"
opponent.support_voided = true;
opponent.option_voided = true;

// Support: "If opponent's Specialty is Darkness, opponent's Support Effect is voided"
if (opponent.specialty === "Darkness") {
  opponent.support_voided = true;
}
```

### Complex Multi-Condition
```javascript
// Custom: Multiple conditions with multiplier
let multiplier = 1;

if (opponent.specialty === "Fire") {
  multiplier += 0.5;
}

if (own.dp_total >= 50) {
  multiplier += 0.5;
}

if (opponent.hp < 300) {
  multiplier += 1;
}

own.c_power = Math.floor(own.c_power * multiplier);
own.t_power = Math.floor(own.t_power * multiplier);
own.x_power = Math.floor(own.x_power * multiplier);
```

## Features

### Read-Only Protection
Certain properties are protected from modification:
- `dp_count`, `dp_total`
- `hand_count`, `deck_count`, `trash_count`

Attempting to modify these will log a warning but won't crash:
```javascript
own.hand_count = 99; // ⚠️ Warning: Cannot modify read-only property
```

### Error Handling
Script errors are caught and reported:
- Syntax errors during validation
- Runtime errors during execution
- Full error context for debugging

### Type Safety
All JavaScript features available:
- Variables (`let`, `const`, `var`)
- Conditionals (`if`, `switch`, `ternary`)
- Loops (`for`, `while`)
- Math operations
- String manipulation

## Testing Your Effects

### Method 1: Use Test Suite
Add your test case to `test-effect.ts`:

```javascript
testEffect(
  "My Custom Effect",
  `
  // Your script here
  own.c_power += 500;
  `,
  {
    own: createMockPlayer({ c_power: 300 }),
    opponent: createMockPlayer()
  }
);
```

### Method 2: Use Custom Tester
Edit `test-custom-effect.ts`:

```javascript
const EFFECT_SCRIPT = `
// Your effect here
if (opponent.hp < own.hp) {
  own.c_power += 200;
}
`;

const OWN_PLAYER = {
  hp: 600,
  c_power: 300
};

const OPPONENT_PLAYER = {
  hp: 400
};
```

Then run:
```bash
bun run test:custom-effect
```

## Integration with Game

### During Battle (Future Implementation)

```typescript
import { EffectRunner } from "./src/system/EffectRunner";

// When X effect triggers
const runner = new EffectRunner();
const context = {
  own: {
    hp: battleState.p1.a_hp,
    c_power: battleState.p1.a_c_power,
    // ... map all fields
  },
  opponent: {
    hp: battleState.p2.a_hp,
    // ... map all fields
  }
};

const result = runner.execute(card.x_effect_script, context);

// Apply changes back to battle state
battleState.p1.a_hp = result.own.hp;
battleState.p1.a_c_power = result.own.c_power;
// ... etc
```

## Database Migration

To use this system with your cards, add columns to `master_cards` table:

```sql
ALTER TABLE master_cards ADD COLUMN x_effect_script TEXT;
ALTER TABLE master_cards ADD COLUMN support_effect_script TEXT;
```

Then populate with JavaScript versions of effects:

```typescript
// Before (plain text):
x_effect: "○ Counter"

// After (script):
x_effect_script: "own.is_countering = true;"
```

## Safety Features

- ✅ No access to Node.js APIs (fs, process, etc.)
- ✅ Read-only property protection
- ✅ Error handling prevents crashes
- ✅ Execution timeout protection (can be added)
- ✅ Sandboxed execution context

## Tips

1. **Keep scripts simple** - Complex logic is harder to debug
2. **Use meaningful variable names** - `multiplier`, `bonus`, etc.
3. **Test edge cases** - Zero values, max values, null checks
4. **Document your effects** - Add comments explaining the logic
5. **Use Math.floor()** - Keep values as integers for game balance

## Troubleshooting

### Script doesn't modify values
- Check you're modifying the right property (own vs opponent)
- Verify property is not read-only
- Check conditional logic with console.log debugging

### Syntax errors
- Run through validator first: `runner.validate(script)`
- Check for typos in property names
- Ensure proper JavaScript syntax

### Unexpected results
- Add console.log() to debug intermediate values
- Test with simplified versions of your script
- Check BEFORE/AFTER output in test results
