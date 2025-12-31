/**
 * Effect execution context for card effects
 * Provides safe access to game state for scripting
 */

export interface PlayerContext {
  // Active Digimon Stats (read/write)
  hp: number;
  c_power: number;
  t_power: number;
  x_power: number;
  selected_attack: "c" | "t" | "x" | null;
  specialty: string | null;
  level: string;

  // Counts (read-only)
  readonly dp_count: number;
  readonly dp_total: number;
  readonly hand_count: number;
  readonly deck_count: number;
  readonly trash_count: number;

  // Flags (read/write)
  is_countering: ("c" | "t" | "x")[];
  is_first_attack: boolean;
  is_crashing: boolean;
  is_reviving: number; // 0 = not reviving, >0 = reviving with this HP value
  is_absorbing: boolean;

  // Effect voiding flags
  jamming: boolean; // X Effect: Jamming - voids opponent's support
  support_voided: boolean; // Support Effect voided by opponent
  option_voided: boolean; // Option Effect voided by opponent
}

export interface EffectContext {
  own: PlayerContext;
  opponent: PlayerContext;

  // Command queue for effect-to-server commands
  // Effects can issue commands like: commands.push("draw-card|own|2")
  commands: string[];
}

/**
 * Create a safe proxy for read-only properties
 */
export function createPlayerProxy(data: PlayerContext): PlayerContext {
  return new Proxy(data, {
    set(target, prop, value) {
      const readOnlyProps = ["dp_count", "dp_total", "hand_count", "deck_count", "trash_count"];

      if (readOnlyProps.includes(prop as string)) {
        console.warn(`Cannot modify read-only property: ${String(prop)}`);
        return false;
      }

      (target as any)[prop] = value;
      return true;
    }
  });
}
