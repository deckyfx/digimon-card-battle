/**
 * Card image utility
 * Constructs card image URLs from card numbers
 */

/**
 * Base path for card images
 */
export const CARD_IMAGE_PATH = "/assets/images/cards";

/**
 * Get image URL for a card
 * @param cardNumber - Card number (e.g., "001", "173")
 * @returns Image URL path
 */
export function getCardImageUrl(cardNumber: string): string {
  return `${CARD_IMAGE_PATH}/${cardNumber}.png`;
}
