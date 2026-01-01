/**
 * Battle State Module - Public API
 *
 * Provides value objects and state management for battle system.
 * Eliminates DRY violations through helper methods and immutable value objects.
 */

// Interfaces
export type {
  IHandCardValue,
  IActiveDigimonValue,
  ISupportCardValue,
  IPlayerBattleState,
  IBattleState,
  IPlayerStatePackedFormat,
  IBattleStatePackedFormat,
} from "./interfaces";

// Value Objects
export { HandCardValue } from "./value-objects/HandCardValue";
export { SupportCardValue } from "./value-objects/SupportCardValue";
export { ActiveDigimonValue } from "./value-objects/ActiveDigimonValue";

// Server State Management
export { PlayerBattleStateServer } from "./BattleStateServer";

// Client State Management
export { BattleStateClient, PlayerBattleStateClient } from "./BattleStateClient";
