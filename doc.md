## Architecture: Server-Authoritative State Management

The battle system uses a **server-authoritative architecture** where:

- **Server**: Maintains the single source of truth for all game state in `BattleServer.ts`
- **Clients**: Pure rendering layer that displays server-provided state

### State Synchronization

All game state is synchronized via `ui|set-value` commands containing the complete `StateValuePlayer` interface:

```typescript
{
  p1: {
    name: string;
    deck_name: string;
    phase: string | null;
    win_count: number;
    // Active digimon stats
    a_name: string;
    a_level: string;
    a_hp: number;
    a_c_power: number;
    a_t_power: number;
    a_x_power: number;
    a_x_effect: string | null;
    a_speciality: string | null;
    a_penalty: string | null;
    a_attack: string | null;
    // Support
    support_effect: string | null;
    // Counts
    dp_total: number;
    dp_count: number;
    deck_count: number;
    trash_count: number;
    // Turn
    is_turn: boolean;
    // Hand cards (full rendering data)
    hand_cards: Record<number, {
      name: string;
      level: string;
      type: string;
      specialty?: string;
      hp?: number;
      cPow?: number;
      tPow?: number;
      xPow?: number;
      xEffect?: string;
      support?: string;
      dpb?: number;
      dpr?: number;
    }>;
  },
  p2: { /* same structure */ }
}
```

**Key Points:**
- Clients receive ALL rendering data through `ui|set-value`
- `ui|move-card` commands are **purely visual animations**
- Clients have minimal logic - just render what server sends
- No client-side state tracking for cards or game state

## Server command to client

### Prompt:

`prompt|[command-id]|[player]|[question]|[button1]|[button2]|...`

#### Description

Tell the client to prompt user and offer buttons / selection to choose

#### Example

`prompt|prompt-redraw|p1|Are you content with your hand?|Redraw|Keep` Ask p1 is and offer two option to choose

#### After Client answer, report back to server

`report|[command-id]|[answer index]`

#### Example

`report|prompt-redraw|1` Reporting back that user select first choice

### Pick

`pick|[command-id]|[player]|[question]|[skipable]|[source]|[source]|...`

#### Description

Tell the client to pick a card or skip it

#### Example

`pick|select-active|p1|Select active Digimon|0|hand-1|hand-3` tell the client to pick a card from hand-1 or hand-3 non skipable

#### After Client answer, report back to server

`report|[command-id]|[source]`

#### Example

`report|select-active|hand-1` Reporting back that user pick from hand-1

or

`report|select-active|` Reporting back that user skip the picker

### Attack

`attack|[command-id]`

#### Description

Tell the client both player have to select an Attack

#### Example

`attack|[command-id]`

#### After Player answer, each report back to server

`attack|[command-id]|[player]|[attack]`

#### Attack Value

- c Circle
- t Triangle
- x Cross

#### Example

`attack|select-attack|p1|c` p1 choose circle attack

### UI Commands: Show Waiting

`ui|[command-id]|wait|[player]:[message]` Notify client to wait while display a message

### UI Commands: Show Dialog

`ui|[command-id]|dialog|[player]:[name]|[message]` Notify client to show a dialog message from [name]

### UI Commands: Set 1st

`ui|[command-id]|set1st|[player]` Notify client to set [player] as 1st Attack turn

### UI Commands: Set Value

`ui|[command-id]|set-value|[player]|[data]` Notify client to set all volatille values

#### Example

`ui|12i34hfd|set-value|{p1:{},p2:{}}`

### UI Commands: Move Card

`ui|[command-id]|move-card|[player]|[source]|[destination]`

**Purpose**: Visual animation only - triggers card movement animation in UI

**Important**: This command does NOT contain card data. All card data is sent via `ui|set-value`. This command only triggers the visual animation of a card moving between positions.

#### Player Values

- p1
- p2

#### Source And Destination Values

- deck
- trash
- hand-1
- hand-2
- hand-3
- hand-4
- armor-1
- armor-2
- armor-3
- active
- support

#### Example

`move|draw-card|p1|deck|support` will tell client to move a card from p1 deck pile to support slot

### UI Commands: Set DP Light

`ui|[command-id]|dp-light|[player]|[number]` Notify client turn on dp light to 0 - 8

### UI Commands: Set Win Light

`ui|[command-id]|win-light|[player]|[number]` Notify client turn on win light to 0 - 3
