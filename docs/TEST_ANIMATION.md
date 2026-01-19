# Testing Your RMMV Animation

Your "Hit Physical" animation is ready to test!

## Quick Test in Browser Console

1. Start the server:
```bash
bun run server
```

2. Open http://localhost:3000/webgl in browser

3. Enable Attack debug mode by setting in `src/webgl/config.ts`:
```typescript
export const DEBUG_ATTACK_OBJECT = true;
```

4. Open browser console and test the animation:

```javascript
// Get the animation manager
const animManager = AnimationManager.getInstance();

// Check if animation loaded
animManager.getRegisteredNames();
// Should show: ["Hit Physical"]

// Test playing the animation manually
const battleAnims = new BattleAnimations(scene);
await battleAnims.playAnimation("Hit Physical", { x: 400, y: 300 });
```

## Option A: Rename Animation (Recommended for Attack Animations)

If you want this to be the "circle attack" animation, rename it in your animations.json:

```json
{
  "animation": {
    "id": 1,
    "name": "attack-circle",  // ← Change from "Hit Physical"
    ...
  }
}
```

Then it will work with:
```typescript
await battleAnims.playAttackAnimation("circle", target);
```

## Option B: Keep Current Name and Use Generic Method

Keep "Hit Physical" and always use:
```typescript
await battleAnims.playAnimation("Hit Physical", target);
```

## Testing in Attack Debug Panel

The Attack debug panel will trigger RMMV animation automatically after slide-in!

Just click the attack buttons and watch for:
1. ✅ Slide-in animation (icons move to center)
2. ✅ RMMV "Hit Physical" animation plays at position

## Expected Console Output

```
[PreloaderScene] Loading animations config...
✅ [AnimationAssets] Loaded 1 animation configs
✅ [AnimationManager] Initialized with 1 animations
📦 [AnimationAssets] Loading sprite sheet: anim_Hit1 from /webgl/assets/animation-sprites/Hit1.png
🔊 [AnimationAssets] Loading sound effect: se_Blow3 from /webgl/assets/se/Blow3.ogg
[PreloaderScene] Animation system initialized: 1 animations, 1 sprites, 1 SFX
🎬 [Attack-player] Animating attack: circle
✅ [Attack-player] Slide-in complete: circle
🎬 [Attack-player] Playing RMMV animation at (640, 500)
✅ [Attack-player] Attack animation complete: circle
```

## Troubleshooting

### Animation doesn't play
- Check browser console for errors
- Verify Hit1.png exists in src/webgl/assets/animation-sprites/
- Verify Blow3.ogg exists in src/webgl/assets/se/
- Check network tab to see if files are loading

### Sprite doesn't show
- Verify Hit1.png is a valid 192×192 cell sprite sheet
- Check if it's in the correct 5-column grid format
- Verify the image loads in browser (open /webgl/assets/animation-sprites/Hit1.png)

### No sound
- Check if browser allows audio (user interaction required)
- Verify Blow3.ogg is valid OGG format
- Check browser audio settings
