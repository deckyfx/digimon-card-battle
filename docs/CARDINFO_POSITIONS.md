# CardInfo Position Configuration

## Current Configuration

### Opponent Zones (Top of Screen)
**Show CardInfo at BOTTOM:**
- ✅ OPPONENT_HAND_1: bottom (line 259)
- ✅ OPPONENT_HAND_2: bottom (line 268)
- ✅ OPPONENT_HAND_3: bottom (line 277)
- ✅ OPPONENT_HAND_4: bottom (line 286)
- ✅ OPPONENT_DECK_PILE: bottom (line 338)
- ✅ OPPONENT_TRASH_PILE: bottom (line 347)

**Show CardInfo at TOP:**
- ✅ OPPONENT_SUPPORT_SLOT: top (line 442)
- ✅ OPPONENT_ACTIVE_DIGIMON_CARD: top (line 733)
- ✅ OPPONENT_ACTIVE_DP_PILE: top (line 617)

### Player Zones (Bottom of Screen)
**Show CardInfo at TOP (all player zones):**
- ✅ PLAYER_HAND_1: top (line 298)
- ✅ PLAYER_HAND_2: top (line 307)
- ✅ PLAYER_HAND_3: top (line 316)
- ✅ PLAYER_HAND_4: top (line 325)
- ✅ PLAYER_DECK_PILE: top (line 365)
- ✅ PLAYER_TRASH_PILE: top (line 356)
- ✅ PLAYER_SUPPORT_SLOT: top (line 433)
- ✅ PLAYER_ACTIVE_DIGIMON_CARD: top (line 587)
- ✅ PLAYER_ACTIVE_DP_PILE: top (line 470)

## Summary

The configuration is **CORRECT** ✅

**Logic:**
- **Opponent's hand/deck/trash** are at the top of the screen → CardInfo shows at **bottom** (so it doesn't cover the cards)
- **Opponent's support/active/dp** are in the middle → CardInfo shows at **top** (easier to read)
- **All player zones** are at the bottom of the screen → CardInfo shows at **top** (so it doesn't go off-screen)

## How It Works

When hovering over a card:
1. Card emits event via `BattleBoardEvents`
2. BattleBoard receives the event with card's `unique_id`
3. BattleBoard finds the card and determines its zone
4. Zone's `cardInfoPosition` property tells CardInfo where to appear
5. CardInfo displays at the specified position with card data
