/**
 * Partner configuration
 * Defines partner-armor relationships and validation
 */

/**
 * Partner armor relationships.
 * Key: Partner card ID, Value: Array of armor card IDs that can be digivolved into.
 */
export const PARTNER_ARMORS: Record<string, string[]> = {
  "175": ["172", "173", "185"], // Veemon -> Flamedramon, Raidramon, Magnamon
  "183": ["180", "174"],        // Hawkmon -> Halsemon, Shurimon
  "190": ["189", "176"],        // Armadillomon -> Digmon, Submarimon
  "184": ["181", "178"],        // Patamon -> Pegasusmon, Butterflymon
  "182": ["179", "188"],        // Gatomon -> Nefertimon, Tylomon
  "187": ["186", "177"],        // Wormmon -> Shadramon, Kongoumon
};

/**
 * All valid partner card IDs
 */
export const PARTNER_CARD_IDS = Object.keys(PARTNER_ARMORS);

/**
 * All armor card IDs (flattened from PARTNER_ARMORS)
 */
export const ALL_ARMOR_CARD_IDS = [...new Set(Object.values(PARTNER_ARMORS).flat())];

/**
 * Maximum number of partners a player can have
 */
export const MAX_PARTNERS = 3;

/**
 * Maximum partner level
 */
export const MAX_PARTNER_LEVEL = 99;

/**
 * Experience required per level
 */
export const EXP_PER_LEVEL = 100;

/**
 * Get available armors for a partner
 */
export function getPartnerArmors(cardId: string): string[] {
  return PARTNER_ARMORS[cardId] ?? [];
}

/**
 * Check if a card ID is a valid partner
 */
export function isPartnerCard(cardId: string): boolean {
  return PARTNER_CARD_IDS.includes(cardId);
}

/**
 * Check if a card ID is an armor card
 */
export function isArmorCard(cardId: string): boolean {
  return ALL_ARMOR_CARD_IDS.includes(cardId);
}

/**
 * Get the partner that owns a specific armor
 */
export function getPartnerForArmor(armorId: string): string | undefined {
  for (const [partnerId, armors] of Object.entries(PARTNER_ARMORS)) {
    if (armors.includes(armorId)) {
      return partnerId;
    }
  }
  return undefined;
}

/**
 * Validate armor for a partner
 */
export function isValidArmorForPartner(partnerId: string, armorId: string): boolean {
  const availableArmors = PARTNER_ARMORS[partnerId];
  if (!availableArmors) return false;
  return availableArmors.includes(armorId);
}
