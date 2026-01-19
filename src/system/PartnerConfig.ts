/**
 * Partner Digimon and Armor Evolution Configuration
 */

/**
 * Partner card IDs mapped to their available armor evolutions
 */
export const PARTNER_ARMORS: Record<string, string[]> = {
  "175": ["172", "173", "185"], // Veemon -> Flamedramon, Raidramon, Magnamon
  "183": ["180", "174"], // Hawkmon -> Halsemon, Shurimon
  "190": ["189", "176"], // Armadillomon -> Digmon, Submarimon
  "184": ["181", "178"], // Patamon -> Pegasusmon, Butterflymon
  "182": ["179", "188"], // Gatomon -> Nefertimon, Tylomon
  "187": ["186", "177"], // Wormmon -> Shadramon, Kongoumon
};

/**
 * All valid partner card IDs
 */
export const PARTNER_CARD_IDS = Object.keys(PARTNER_ARMORS);

/**
 * All armor card IDs (flattened from PARTNER_ARMORS)
 */
export const ALL_ARMOR_CARD_IDS = [
  ...new Set(Object.values(PARTNER_ARMORS).flat()),
];

/**
 * Get available armors for a partner
 */
export function getPartnerArmors(cardId: string): string[] {
  return PARTNER_ARMORS[cardId] ?? [];
}

/**
 * Check if a card ID is a partner card
 */
export function isPartnerCard(cardId: string): boolean {
  return PARTNER_CARD_IDS.includes(cardId);
}
