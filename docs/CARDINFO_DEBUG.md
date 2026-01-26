# CardInfo Debug Guide

## What to Check When Running the Game

### 1. Console Logs When Game Starts

Look for these logs in order:
```
📄 [CardInfo] Created at (...) with size ... (hidden by default)
✅ [BattleBoard] CardInfo connected for card highlighting
📋 [BattleBoard] CardInfo object: [Object]
📋 [BattleBoard] CardInfo visible: false
📋 [BattleBoard] CardInfo depth: 1000
```

### 2. Console Logs When Cards Are Rendered

For each face-up card, you should see:
```
🔗 [BattleBoard] Adding hover events to card: [CardName] at [position]
```

For face-down cards (like deck), you should see:
```
⏭️ [BattleBoard] Skipping hover events for card: [CardName] (faceUp=false, cardInfo=true)
```

### 3. Console Logs When Hovering Over a Card

When you move your mouse over a face-up card, you should see:
```
🖱️ [BattleBoard] Pointer over card: [CardName]
🔍 [BattleBoard] showCardInfoForCard called for [CardName]
📍 [BattleBoard] Zone key for [position]: [ZONE_KEY]
📍 [BattleBoard] Zone cardInfoPosition: top (or bottom)
✨ [BattleBoard] Setting CardInfo display mode to: top
📋 [BattleBoard] CardInfo before setDisplayMode - visible: false, x: ..., y: ...
🎨 [CardInfo] setDisplayMode called with mode: top
🎨 [CardInfo] Before - visible: false, x: ..., y: ..., depth: 1000
🎨 [CardInfo] Set to top position: (135, 50)
🎨 [CardInfo] After - visible: true, x: 135, y: 50
📋 [BattleBoard] CardInfo after setDisplayMode - visible: true, x: 135, y: 50
```

### 4. Console Logs When Moving Mouse Away

```
🖱️ [BattleBoard] Pointer out from card
🎨 [CardInfo] setDisplayMode called with mode: hidden
🎨 [CardInfo] Set to hidden
```

## Manual Browser Console Test

Open browser console (F12) and run:

```javascript
// Test 1: Check if CardInfo exists
const scene = window.game.scene.getScene('InBattleScene');
console.log('Scene:', scene);
console.log('CardInfo:', scene.cardInfo);
console.log('CardInfo visible:', scene.cardInfo?.visible);

// Test 2: Manually show CardInfo at top
if (scene.cardInfo) {
  scene.cardInfo.setDisplayMode('top');
  console.log('CardInfo should now be visible at top');
}

// Test 3: Wait 2 seconds, then hide
setTimeout(() => {
  if (scene.cardInfo) {
    scene.cardInfo.setDisplayMode('hidden');
    console.log('CardInfo should now be hidden');
  }
}, 2000);

// Test 4: Check BattleBoard has CardInfo reference
console.log('BattleBoard:', scene.battleBoard);
console.log('BattleBoard.cardInfo:', scene.battleBoard?.cardInfo);
```

## Common Issues

### Issue 1: CardInfo Not Created
**Symptom**: No "CardInfo Created" log
**Solution**: Check if "card-info" asset is loaded in PreBattleScene

### Issue 2: Hover Events Not Attached
**Symptom**: No "Adding hover events" logs
**Solution**: Check that `this.cardInfo` is set before `renderPlayerCards()` is called

### Issue 3: Hover Events Not Firing
**Symptom**: No "Pointer over card" logs when hovering
**Solution**:
- Check if cards are actually face-up
- Check browser console for Phaser errors
- Verify Card's interactiveRect is working

### Issue 4: CardInfo Exists But Not Visible
**Symptom**: setDisplayMode logs show visible=true but CardInfo not visible on screen
**Solution**:
- Check z-index/depth (should be 1000)
- Check if CardInfo is behind another object
- Check CardInfo dimensions (should be 1000x[height])
- Use browser DevTools to inspect Phaser canvas

### Issue 5: Wrong Position
**Symptom**: CardInfo appears in wrong place or off-screen
**Solution**:
- Verify TOP_POSITION = {x: 135, y: 50}
- Verify BOTTOM_POSITION = {x: 135, y: 390}
- Check if zone's cardInfoPosition is correct

## Expected Behavior

### Player Cards
- **Hand cards (hand-0 to hand-3)**: Should be face-up → CardInfo shows on hover at TOP
- **Deck cards**: Face-down → No hover events
- **Active Digimon (active-0)**: Face-up → CardInfo shows on hover at TOP
- **DP cards (dp-0 to dp-7)**: Face-up → CardInfo shows on hover at TOP
- **Support card**: May be face-down until revealed
- **Trash cards**: Face-up → CardInfo shows on hover at TOP

### Opponent Cards
- **Hand cards**: Face-down → No hover events
- **Deck cards**: Face-down → No hover events
- **Active Digimon**: Face-down → No hover events
- **DP cards**: Face-down → No hover events
- **Support card**: Face-down → No hover events
- **Trash cards**: Face-up → CardInfo shows on hover at BOTTOM
