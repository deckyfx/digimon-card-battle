# RMMV Animation Integration Guide

Complete integration of RPG Maker MV Animation Player for Digimon Card Battle

## ✅ Integration Status

**COMPLETED** - The RMMV Animation Player is fully integrated and ready to use!

### What's Integrated

- ✅ **AnimationPlayerManager** from `@decky.fx/rmmv-animation-player`
- ✅ **AnimationManager** singleton wrapper for game-specific API
- ✅ **BattleAnimations** helper class for high-level animation methods
- ✅ **PreloaderScene** updated to load and preload all animation assets
- ✅ **Attack object** integrated with RMMV animations (slide-in + RMMV animation)
- ✅ **Asset loaders** for sprite sheets and sound effects

---

## 📦 Architecture Overview

```
PreloaderScene
  ↓
  1. Load animations.json config
  2. Initialize AnimationManager with configs
  3. Get aggregated assets (spritesheets + SFX)
  4. Preload ALL assets in Phaser preload phase
  ↓
BattleBoardScene
  ↓
  Use BattleAnimations helper:
    - playAttackAnimation(type, target)
    - playDamageAnimation(target)
    - playDigivolutionAnimation(target)
    - playSupportAnimation(type, target)
```

---

## 📂 File Structure

```
digimon-card-battle/
├── public/webgl/assets/
│   ├── animations/
│   │   └── animations.json          # ← PUT YOUR ANIMATION CONFIGS HERE
│   ├── animation-sprites/
│   │   ├── Hit1.png                 # ← PUT YOUR 192x192 SPRITE SHEETS HERE
│   │   ├── Fire1.png
│   │   └── ...
│   └── se/
│       ├── attack1.ogg              # ← PUT YOUR SOUND EFFECTS HERE
│       ├── heal1.ogg
│       └── ...
│
├── src/webgl/
│   ├── managers/
│   │   └── AnimationManager.ts      # Singleton wrapper
│   ├── helpers/
│   │   └── BattleAnimations.ts      # High-level API
│   ├── loaders/
│   │   └── animationAssets.ts       # Asset loading
│   ├── objects/
│   │   └── Attack.ts                # Integrated with RMMV animations
│   └── scenes/
│       └── PreloaderScene.ts        # Loads and preloads animations
```

---

## 🔧 How to Add Your Animations

### Step 1: Prepare Your Animation Files

From your RMMV Animation Studio, export animation configs and gather assets:

#### Animation Configs
Export your animations using the studio's export feature. You should get JSON files like:

```json
{
  "animation": {
    "id": 1,
    "name": "attack-circle",
    "position": 1,
    "animation1Name": "Hit1",
    "animation1Hue": 0,
    "animation2Name": "",
    "animation2Hue": 0,
    "frames": [...],
    "timings": [...]
  },
  "assets": {
    "spritesheets": [
      {
        "name": "Hit1",
        "path": "assets/img/animations/Hit1.png",
        "hue": 0,
        "slot": 1
      }
    ],
    "soundEffects": [
      {
        "name": "Blow1",
        "path": "assets/se/Blow1.ogg"
      }
    ]
  },
  "metadata": {...}
}
```

### Step 2: Create animations.json

Combine all your exported animation configs into a single `animations.json` array:

```json
[
  {
    "animation": {
      "id": 1,
      "name": "attack-circle",
      ...
    },
    "assets": {...},
    "metadata": {...}
  },
  {
    "animation": {
      "id": 2,
      "name": "attack-triangle",
      ...
    },
    "assets": {...},
    "metadata": {...}
  },
  {
    "animation": {
      "id": 3,
      "name": "attack-cross",
      ...
    },
    "assets": {...},
    "metadata": {...}
  }
]
```

**Save this to**: `public/webgl/assets/animations/animations.json`

### Step 3: Add Sprite Sheets

Copy your 192×192 sprite sheet PNG files to:
```
public/webgl/assets/animation-sprites/
```

Example:
- `Hit1.png`
- `Fire1.png`
- `Thunder1.png`

### Step 4: Add Sound Effects

Copy your sound effect OGG files to:
```
public/webgl/assets/se/
```

Example:
- `Blow1.ogg`
- `Fire1.ogg`
- `Thunder1.ogg`

### Step 5: Update Animation Names (If Needed)

The system expects these animation names in `BattleAnimations.ts`:

```typescript
export const BATTLE_ANIMATION_NAMES = {
  // Attack animations - MUST MATCH YOUR animations.json NAMES
  ATTACK_CIRCLE: "attack-circle",
  ATTACK_TRIANGLE: "attack-triangle",
  ATTACK_CROSS: "attack-cross",

  // Damage/hit animations
  DAMAGE_HIT: "damage-hit",
  DAMAGE_CRITICAL: "damage-critical",

  // Support animations
  SUPPORT_HEAL: "support-heal",
  SUPPORT_BUFF: "support-buff",
  SUPPORT_DEBUFF: "support-debuff",

  // Digivolution
  DIGIVOLUTION: "digivolution",

  // Card animations
  CARD_DRAW: "card-draw",
  CARD_PLAY: "card-play",
  CARD_DISCARD: "card-discard",
};
```

**If your animation names differ**, update this object in:
`src/webgl/helpers/BattleAnimations.ts`

---

## 🎮 Usage Examples

### Example 1: Play Attack Animation in Attack Object (Already Integrated!)

The `Attack` object now automatically plays RMMV animations:

```typescript
// In BattleBoardScene or debug panel
const attack = new Attack(this, 640, 500, "player");

// This will:
// 1. Play slide-in animation (UI indicator)
// 2. Play RMMV attack animation at the position
await attack.animateAttack("circle");
```

### Example 2: Play Damage Animation

```typescript
import { BattleAnimations } from "../helpers/BattleAnimations";

// In your scene
const battleAnims = new BattleAnimations(this);

// Play damage animation on a sprite
const enemySprite = this.add.sprite(400, 300, "enemy");
await battleAnims.playDamageAnimation(enemySprite);

// Play critical hit animation
await battleAnims.playDamageAnimation(enemySprite, true);
```

### Example 3: Play Digivolution Animation

```typescript
const battleAnims = new BattleAnimations(this);

// Play on a card sprite
const cardSprite = this.add.sprite(200, 300, "card");
await battleAnims.playDigivolutionAnimation(cardSprite);
```

### Example 4: Play Support Animation

```typescript
const battleAnims = new BattleAnimations(this);

// Heal animation
await battleAnims.playSupportAnimation("heal", { x: 400, y: 300 });

// Buff animation
await battleAnims.playSupportAnimation("buff", playerSprite);

// Debuff animation
await battleAnims.playSupportAnimation("debuff", enemySprite);
```

### Example 5: Chain Multiple Animations

```typescript
const battleAnims = new BattleAnimations(this);

// Sequential animations
await battleAnims.playAttackAnimation("circle", enemy);
await battleAnims.playDamageAnimation(enemy);

// Check if enemy defeated
if (enemyHP <= 0) {
  await battleAnims.playAnimation("defeat", enemy);
}
```

### Example 6: Play Custom Animation by Name

```typescript
const battleAnims = new BattleAnimations(this);

// If you add custom animations to animations.json
await battleAnims.playAnimation("my-custom-animation", { x: 400, y: 300 });
```

---

## 🎯 Animation Flow

### Current Flow: Attack Animation

```
User clicks attack button
  ↓
AttackDebugPanel emits event: "attack:player"
  ↓
BattleBoardScene.setupAttackDebugListeners()
  ↓
attackPlayer.animateAttack("circle")
  ↓
1. Slide-in animation (300ms)
   - Triangle slides from left
   - Cross slides from right
   - Circle slides from bottom/top
   - Show selected attack icon
  ↓
2. RMMV animation plays (duration varies)
   - Sprite-based animation at position
   - Sound effects play
   - Flash effects (if configured)
  ↓
Animation complete ✅
```

---

## 🔍 Debugging

### Check if Animations Loaded

Open browser console and look for:

```
[PreloaderScene] Animation system initialized: 3 animations, 5 sprites, 3 SFX
✅ [AnimationManager] Initialized with 3 animations
```

### Check Available Animations

In browser console:

```javascript
// Check registered animations
AnimationManager.getInstance().getRegisteredNames();
// Output: ["attack-circle", "attack-triangle", "attack-cross"]

// Check if specific animation exists
AnimationManager.getInstance().isRegisteredByName("attack-circle");
// Output: true
```

### Common Issues

**Problem**: Animations don't load
- ✅ Check `animations.json` exists at `public/webgl/assets/animations/animations.json`
- ✅ Check JSON is valid (use JSONLint)
- ✅ Check browser console for errors

**Problem**: Sprites don't show
- ✅ Check sprite sheets are in `public/webgl/assets/animation-sprites/`
- ✅ Check file names match `assets.spritesheets[].name` in animations.json
- ✅ Check sprite sheets are 192×192 cells in 5-column grid

**Problem**: No sound
- ✅ Check sound files are in `public/webgl/assets/se/`
- ✅ Check file names match `assets.soundEffects[].name` in animations.json
- ✅ Check browser allows audio playback (user interaction required)
- ✅ Check files are in OGG format

**Problem**: Animation plays at wrong position
- ✅ Check `animation.position` in config (0=head, 1=center, 2=feet, 3=screen)
- ✅ Pass sprite object instead of position for accurate positioning

---

## 🚀 Performance Tips

### Asset Optimization

- **Sprite Sheets**: Keep under 2MB each, use PNG compression
- **Sound Effects**: Use OGG format, keep under 100KB each
- **Animations**: Limit to 60 frames or less per animation

### Preloading Benefits

All assets are preloaded in PreloaderScene, so:
- ✅ **Zero loading delays** during gameplay
- ✅ **Instant playback** when animations are triggered
- ✅ **Asset deduplication** - shared sprites loaded once

---

## 📝 Next Steps

1. **Export your animations** from RMMV Animation Studio
2. **Create animations.json** with all animation configs
3. **Add sprite sheets** to `public/webgl/assets/animation-sprites/`
4. **Add sound effects** to `public/webgl/assets/se/`
5. **Run the game**: `bun run server`
6. **Test animations** using the Attack debug panel

---

## 📚 API Reference

### AnimationManager

```typescript
// Get singleton instance
const animManager = AnimationManager.getInstance();

// Play animation by ID
await animManager.play(1, { x: 400, y: 300 });

// Play animation by name
await animManager.playByName("attack-circle", { x: 400, y: 300 });

// Check if registered
animManager.isRegistered(1); // by ID
animManager.isRegisteredByName("attack-circle"); // by name

// Stop animations
animManager.stop(1); // stop specific animation
animManager.stopAll(); // stop all animations

// Get info
animManager.getRegisteredIds(); // [1, 2, 3]
animManager.getRegisteredNames(); // ["attack-circle", "attack-triangle", ...]
animManager.getActiveCount(); // total active animations
```

### BattleAnimations

```typescript
// Create helper
const battleAnims = new BattleAnimations(scene);

// Attack animations
await battleAnims.playAttackAnimation("circle", target);
await battleAnims.playAttackAnimation("triangle", target);
await battleAnims.playAttackAnimation("cross", target);

// Damage animations
await battleAnims.playDamageAnimation(target);
await battleAnims.playDamageAnimation(target, true); // critical hit

// Support animations
await battleAnims.playSupportAnimation("heal", target);
await battleAnims.playSupportAnimation("buff", target);
await battleAnims.playSupportAnimation("debuff", target);

// Digivolution
await battleAnims.playDigivolutionAnimation(target);

// Card animations
await battleAnims.playCardAnimation("draw", position);
await battleAnims.playCardAnimation("play", position);
await battleAnims.playCardAnimation("discard", position);

// Generic animation
await battleAnims.playAnimation("custom-name", target);

// Stop all
battleAnims.stopAll();
```

---

## ✨ Summary

The RMMV Animation Player is **fully integrated** and ready to use!

Just add your animation files following the structure above, and the system will:
1. ✅ Load them automatically in PreloaderScene
2. ✅ Preload all assets (sprites + sound)
3. ✅ Provide easy-to-use API via BattleAnimations
4. ✅ Play animations with flash effects and sound
5. ✅ Handle errors gracefully (no crashes if animations missing)

**The Attack object already uses this system** - when you click an attack button, it plays both the slide-in UI animation AND the RMMV attack animation!

Happy animating! 🎨✨
