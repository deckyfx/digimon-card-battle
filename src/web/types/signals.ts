/**
 * Signal Types - Server command signal definitions for animation queue
 *
 * The Global Signal Queue processes all server signals sequentially to prevent
 * animation chaos and ensure proper state synchronization.
 */

/**
 * Base signal interface with common properties
 */
interface BaseSignal {
  id: string;
  timestamp: number;
}

/**
 * Move animation signal - Triggers card movement animation
 * Format: ui|cmdId|move-card|player|from|to|movingCardId|sourceAfterCardId|targetAfterCardId
 *
 * Card ID values:
 * - "" (empty string): Blank/empty zone
 * - "back": Card back (face-down)
 * - Card number (e.g., "ST1-01"): Specific card image
 */
export interface MoveSignal extends BaseSignal {
  type: "move";
  player: string; // "p1" or "p2"
  from: string; // "deck", "hand-1", "active", etc.
  to: string; // "hand-2", "trash", "support", etc.
  movingCardId: string; // Card being animated ("", "back", or card number)
  sourceAfterCardId: string; // What source zone shows after card leaves
  targetAfterCardId: string; // What target zone shows after card arrives
}

/**
 * State update signal - Updates battle state (MessagePack encoded)
 * Format: ui|cmdId|set-value-msgpack|data
 */
export interface StateSignal extends BaseSignal {
  type: "state";
  data: string; // MessagePack base64 encoded data
}

/**
 * Prompt signal - Displays user prompt dialog
 * Format: prompt|cmdId||question|...buttons
 */
export interface PromptSignal extends BaseSignal {
  type: "prompt";
  question: string;
  buttons: string[];
}

/**
 * Pick signal - Card selection prompt
 * Format: pick|cmdId||question|skipable|...sources
 */
export interface PickSignal extends BaseSignal {
  type: "pick";
  question: string;
  options: string[];
  skipable: boolean;
}

/**
 * Attack selection prompt signal - Shows attack type selection UI
 * Format: attack|cmdId
 *
 * Note: Attack animations are triggered via cue signals (ui|cue|attacks|p1|true)
 */
export interface AttackSignal extends BaseSignal {
  type: "attack";
}

/**
 * Info signal - Non-blocking information message
 * Format: info|cmdId|message
 */
export interface InfoSignal extends BaseSignal {
  type: "info";
  message: string;
}

/**
 * Cue signal - Triggers visual effects and animations
 * Format: cue|cmdId|cueName|...params
 *
 * Examples:
 * - cue|id|battle-start          - Show countdown, trigger battle start
 * - cue|id|phase-change|setup    - Phase transition animation
 * - cue|id|turn-start|p1         - Turn indicator
 */
export interface CueSignal extends BaseSignal {
  type: "cue";
  cue: string; // "battle-start", "phase-change", "turn-start", etc.
  params?: string[]; // Optional parameters for the cue
}

/**
 * Dialog signal - Shows narrative dialog text
 * Format: ui|dialog|targetPlayer|speaker|message
 *
 * Examples:
 * - ui|dialog|p1|Mameo|Ha ha ha, i will beat you!
 * - ui|dialog|p2|System|Since Taichi has no digimon, taichi get the turn.
 */
export interface DialogSignal extends BaseSignal {
  type: "dialog";
  targetPlayer: string; // "p1" or "p2" - which player should see this
  speaker: string; // Who is speaking (e.g., "Mameo", "System")
  message: string; // The dialog text
}

/**
 * Union type for all server signals
 */
export type ServerSignal =
  | MoveSignal
  | StateSignal
  | PromptSignal
  | PickSignal
  | AttackSignal
  | InfoSignal
  | CueSignal
  | DialogSignal;
