/**
 * Zone parsing utilities for animation system
 */

/**
 * Extracts the zone type from a zone string
 * Examples:
 * - "hand-1" → "hand"
 * - "deck" → "deck"
 * - "active" → "active"
 */
export const parseZone = (zoneString: string): string => {
  return zoneString.split("-")[0] || zoneString;
};

/**
 * Extracts the slot number from a zone string
 * Examples:
 * - "hand-1" → 1
 * - "deck" → undefined
 * - "hand-4" → 4
 */
export const parseSlot = (zoneString: string): number | undefined => {
  const parts = zoneString.split("-");
  return parts[1] ? parseInt(parts[1], 10) : undefined;
};

/**
 * Builds a full zone key for ref lookup
 * Examples:
 * - ("p1", "hand-2") → "p1-hand-2"
 * - ("p2", "active") → "p2-active"
 */
export const buildZoneKey = (player: string, zone: string): string => {
  return `${player}-${zone}`;
};
