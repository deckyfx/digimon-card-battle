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

// ============================================================================
// SORT DIRECTION ENUMS
// ============================================================================

/**
 * Sort direction for ordering results
 *
 * @property Asc - Ascending order (A-Z, 0-9, oldest-newest)
 * @property Desc - Descending order (Z-A, 9-0, newest-oldest)
 */
export const SortDirection = {
  Asc: "asc",
  Desc: "desc",
} as const;

/**
 * Type representing valid sort directions
 */
export type SortDirection = (typeof SortDirection)[keyof typeof SortDirection];

/**
 * Array of valid SortDirection values for validation
 */
export const SortDirectionValues = Object.values(SortDirection) as readonly SortDirection[];

// ============================================================================
// CARD SORT ENUMS
// ============================================================================

/**
 * Sort fields for card ordering
 *
 * @property Number - Sort by card number/ID
 * @property Name - Sort by card name (alphabetical)
 * @property Type - Sort by card type (digimon, option)
 * @property Specialty - Sort by card specialty/color (fire, ice, nature, dark, rare)
 * @property Level - Sort by card level/rank (rookie, champion, ultimate, mega)
 * @property Hp - Sort by HP (hit points)
 * @property Dpr - Sort by DPR (DP per round)
 */
export const CardSortBy = {
  Number: "number",
  Name: "name",
  Type: "type",
  Specialty: "specialty",
  Level: "level",
  Hp: "hp",
  Dpr: "dpr",
} as const;

/**
 * Type representing valid card sort fields
 */
export type CardSortBy = (typeof CardSortBy)[keyof typeof CardSortBy];

/**
 * Array of valid CardSortBy values for validation
 */
export const CardSortByValues = Object.values(CardSortBy) as readonly CardSortBy[];
