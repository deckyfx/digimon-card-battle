# CLI Battle Client

Visual terminal client for the Digimon Card Battle game using Ink (React for CLI).

## Features

- 📊 Real-time battle state visualization
- 🎨 Colored battle arena with player info, hand cards, active Digimon stats
- ⚔️ Interactive prompts for game actions
- 🏆 Win indicators and DP (Digivolution Points) tracking
- 💫 Smooth terminal UI with Ink

## Running the CLI Client

### Player 1 (Mameo)
```bash
bun run cli-client1
```

### Player 2 (Taichi)
```bash
bun run cli-client2
```

## Game Controls

### During Prompts
- **Number keys (1-9)**: Select options from prompts
- **0**: Skip (when available)

### During Attack Selection
- **C**: Circle attack
- **T**: Triangle attack
- **X**: Cross attack

## Battle UI Layout

```
┌─────────────────────────────────────────┐
│         ⚔️  DIGIMON CARD BATTLE ⚔️       │
└─────────────────────────────────────────┘

┌─ Opponent (P2) ───────────────────────┐
│ Name | Deck Name          TURN INFO   │
│                                        │
│ Wins  Hand Cards         Deck/Trash   │
│ ★★☆   [1][2][3][4]      Deck: 20      │
│                         Trash: 5      │
└────────────────────────────────────────┘

┌─ Battle Area ──────────────────────────┐
│   [P2 Active]   VS   [P1 Active]      │
│                                        │
│   HP: 500            HP: 600          │
│   ○: 350             ○: 300           │
│   △: 210             △: 250           │
│   ✕: 0               ✕: 170           │
│   DP: 20 (1/8)       DP: 40 (2/8)     │
│   ●●●●●○○○           ●●●●○○○○           │
└────────────────────────────────────────┘

┌─ My Area (P1) ─────────────────────────┐
│ Deck: 26          [1][2][3][4]  ★★★   │
│ Trash: 2                               │
│                                        │
│ Name | Deck Name          TURN INFO   │
└────────────────────────────────────────┘

┌─ Current Action ───────────────────────┐
│ SELECT YOUR ATTACK                     │
│ Press: [C]ircle | [T]riangle | [X]    │
└────────────────────────────────────────┘
```

## Battle State Information

### Active Digimon Display
- **HP**: Current health points (color-coded: green > yellow > red)
- **Specialty**: Fire, Ice, Nature, Darkness (color-coded)
- **Penalty**: Half/Quarter power indicators
- **Attacks**: Circle (○), Triangle (△), Cross (✕) power values
- **X Effect**: Special cross attack effects
- **DP**: Digivolution Points with visual pile (●●○○○○○○)
- **Support**: Active support card effects

### Win Indicator
- **★**: Won round
- **☆**: Not won yet
- **3/3 wins**: Victory!

## Development

### File Structure
```
src/cli-client/
├── cli-client1.tsx      # P1 entry point
├── cli-client2.tsx      # P2 entry point
├── App.tsx              # Main app with WebSocket connection
├── BattleArena.tsx      # Main battle layout
├── PlayerInfo.tsx       # Player name and deck info
├── HandArea.tsx         # Hand card slots
├── ActiveArea.tsx       # Active Digimon stats
├── WinIndicator.tsx     # Win progress display
└── README.md            # This file
```

### Dependencies
- **ink**: React renderer for interactive CLI applications
- **react**: UI framework
- **ClientSDK**: WebSocket client for battle server

## Tips

- Use a terminal with good Unicode support for best visuals
- Recommended terminal size: 120x40 or larger
- Enable color support in your terminal
- The UI updates in real-time as the battle progresses
