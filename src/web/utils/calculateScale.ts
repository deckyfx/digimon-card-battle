/**
 * Card size constants and scale calculation utilities
 */

/**
 * Card sizes for different zones (width x height in pixels)
 * These match the CSS sizes defined in Card.css
 */
export const CARD_SIZES = {
  deck: { width: 80, height: 110 }, // Small
  hand: { width: 120, height: 165 }, // Medium
  active: { width: 160, height: 220 }, // Large
  support: { width: 120, height: 165 }, // Medium
  trash: { width: 80, height: 110 }, // Small
  dp: { width: 80, height: 110 }, // Small
} as const;

export type ZoneType = keyof typeof CARD_SIZES;

/**
 * Base card width for scale calculations
 * All scales are relative to this base size
 */
const BASE_CARD_WIDTH = 120; // Medium card size

/**
 * Calculates the scale factors for a card moving between zones
 *
 * @param fromZone - Source zone type (e.g., "deck", "hand")
 * @param toZone - Destination zone type (e.g., "hand", "active")
 * @param baseWidth - Base width for calculations (default: BASE_CARD_WIDTH)
 * @returns Object with fromScale and toScale values
 */
export const calculateScale = (
  fromZone: string,
  toZone: string,
  baseWidth: number = BASE_CARD_WIDTH
): { fromScale: number; toScale: number } => {
  const fromSize = CARD_SIZES[fromZone as ZoneType] || { width: BASE_CARD_WIDTH };
  const toSize = CARD_SIZES[toZone as ZoneType] || { width: BASE_CARD_WIDTH };

  return {
    fromScale: fromSize.width / baseWidth,
    toScale: toSize.width / baseWidth,
  };
};
