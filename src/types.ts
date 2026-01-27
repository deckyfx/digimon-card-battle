/**
 * Global Type Definitions
 *
 * Centralized location for shared types, enums, and constants
 * used across the application.
 */

// ============================================================================
// DECK ENUMS
// ============================================================================

/**
 * Sort modes for deck card ordering
 *
 * @property Id - Sort by card ID (default order)
 * @property Rank - Sort by card rank/level (R, C, U, A, partner)
 * @property Specialty - Sort by card specialty/color (fire, ice, nature, dark, rare)
 * @property Type - Sort by card type (digimon, option)
 */
export const SortDeckBy = {
  Id: "id",
  Rank: "rank",
  Specialty: "specialty",
  Type: "type",
} as const;

/**
 * Type representing valid deck sort modes
 */
export type SortDeckBy = (typeof SortDeckBy)[keyof typeof SortDeckBy];

/**
 * Array of valid SortDeckBy values for validation
 */
export const SortDeckByValues = Object.values(SortDeckBy) as readonly SortDeckBy[];
