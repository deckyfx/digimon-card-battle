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

// ============================================================================
// CARD TYPE ENUMS
// ============================================================================

/**
 * Card types
 *
 * @property Digimon - Digimon character card
 * @property Option - Option/action card
 */
export const CardType = {
  Digimon: "digimon",
  Option: "option",
} as const;

/**
 * Type representing valid card types
 */
export type CardType = (typeof CardType)[keyof typeof CardType];

/**
 * Array of valid CardType values for validation
 */
export const CardTypeValues = Object.values(CardType) as readonly CardType[];

// ============================================================================
// CARD LEVEL ENUMS
// ============================================================================

/**
 * Card levels (ranks)
 *
 * @property R - Rookie level
 * @property C - Champion level
 * @property U - Ultimate level
 * @property A - Armor level
 * @property None - No level (for option cards)
 */
export const CardLevel = {
  R: "R",
  C: "C",
  U: "U",
  A: "A",
  None: "none",
} as const;

/**
 * Type representing valid card levels
 */
export type CardLevel = (typeof CardLevel)[keyof typeof CardLevel];

/**
 * Array of valid CardLevel values for validation
 */
export const CardLevelValues = Object.values(CardLevel) as readonly CardLevel[];

// ============================================================================
// CARD SPECIALTY ENUMS
// ============================================================================

/**
 * Card specialties (colors)
 *
 * @property Fire - Fire specialty
 * @property Ice - Ice specialty
 * @property Nature - Nature specialty
 * @property Darkness - Darkness specialty
 * @property Rare - Rare specialty
 * @property None - No specialty (for option cards)
 */
export const CardSpecialty = {
  Fire: "Fire",
  Ice: "Ice",
  Nature: "Nature",
  Darkness: "Darkness",
  Rare: "Rare",
  None: "none",
} as const;

/**
 * Type representing valid card specialties
 */
export type CardSpecialty = (typeof CardSpecialty)[keyof typeof CardSpecialty];

/**
 * Array of valid CardSpecialty values for validation
 */
export const CardSpecialtyValues = Object.values(CardSpecialty) as readonly CardSpecialty[];

// ============================================================================
// CARD FILTER ENUMS (with "all" option)
// ============================================================================

/**
 * Card specialty filter options (extends CardSpecialty with "all")
 *
 * @property All - Show all specialties (no filter)
 * @property Fire - Fire specialty
 * @property Ice - Ice specialty
 * @property Nature - Nature specialty
 * @property Darkness - Darkness specialty
 * @property Rare - Rare specialty
 */
export const FilterCardSpecialty = {
  All: "all",
  Fire: "Fire",
  Ice: "Ice",
  Nature: "Nature",
  Darkness: "Darkness",
  Rare: "Rare",
} as const;

/**
 * Type representing valid card specialty filter options
 */
export type FilterCardSpecialty = (typeof FilterCardSpecialty)[keyof typeof FilterCardSpecialty];

/**
 * Array of valid FilterCardSpecialty values for validation
 */
export const FilterCardSpecialtyValues = Object.values(FilterCardSpecialty) as readonly FilterCardSpecialty[];

/**
 * Card level filter options (extends CardLevel with "all" and "partner")
 *
 * @property All - Show all levels (no filter)
 * @property Partner - Partner Digimon
 * @property R - Rookie level
 * @property C - Champion level
 * @property U - Ultimate level
 * @property A - Armor level
 */
export const FilterCardLevel = {
  All: "all",
  Partner: "partner",
  R: "R",
  C: "C",
  U: "U",
  A: "A",
} as const;

/**
 * Type representing valid card level filter options
 */
export type FilterCardLevel = (typeof FilterCardLevel)[keyof typeof FilterCardLevel];

/**
 * Array of valid FilterCardLevel values for validation
 */
export const FilterCardLevelValues = Object.values(FilterCardLevel) as readonly FilterCardLevel[];
