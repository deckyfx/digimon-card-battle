/**
 * Zone Position Tracking Hook
 *
 * Provides refs for all battle zones and a function to get screen positions
 * for animation calculations.
 */

import { useRef } from "react";

export interface ZonePosition {
  x: number; // Center X coordinate
  y: number; // Center Y coordinate
  width: number;
  height: number;
}

export interface ZoneRefs {
  // Player 1 zones
  "p1-deck": React.RefObject<HTMLDivElement | null>;
  "p1-hand-1": React.RefObject<HTMLDivElement | null>;
  "p1-hand-2": React.RefObject<HTMLDivElement | null>;
  "p1-hand-3": React.RefObject<HTMLDivElement | null>;
  "p1-hand-4": React.RefObject<HTMLDivElement | null>;
  "p1-active": React.RefObject<HTMLDivElement | null>;
  "p1-support": React.RefObject<HTMLDivElement | null>;
  "p1-trash": React.RefObject<HTMLDivElement | null>;
  "p1-dp": React.RefObject<HTMLDivElement | null>;

  // Player 2 zones
  "p2-deck": React.RefObject<HTMLDivElement | null>;
  "p2-hand-1": React.RefObject<HTMLDivElement | null>;
  "p2-hand-2": React.RefObject<HTMLDivElement | null>;
  "p2-hand-3": React.RefObject<HTMLDivElement | null>;
  "p2-hand-4": React.RefObject<HTMLDivElement | null>;
  "p2-active": React.RefObject<HTMLDivElement | null>;
  "p2-support": React.RefObject<HTMLDivElement | null>;
  "p2-trash": React.RefObject<HTMLDivElement | null>;
  "p2-dp": React.RefObject<HTMLDivElement | null>;
}

/**
 * Hook that provides zone refs and position calculation
 */
export const useZonePositions = () => {
  // Create refs for all zones
  const zones: ZoneRefs = {
    "p1-deck": useRef<HTMLDivElement>(null),
    "p1-hand-1": useRef<HTMLDivElement>(null),
    "p1-hand-2": useRef<HTMLDivElement>(null),
    "p1-hand-3": useRef<HTMLDivElement>(null),
    "p1-hand-4": useRef<HTMLDivElement>(null),
    "p1-active": useRef<HTMLDivElement>(null),
    "p1-support": useRef<HTMLDivElement>(null),
    "p1-trash": useRef<HTMLDivElement>(null),
    "p1-dp": useRef<HTMLDivElement>(null),

    "p2-deck": useRef<HTMLDivElement>(null),
    "p2-hand-1": useRef<HTMLDivElement>(null),
    "p2-hand-2": useRef<HTMLDivElement>(null),
    "p2-hand-3": useRef<HTMLDivElement>(null),
    "p2-hand-4": useRef<HTMLDivElement>(null),
    "p2-active": useRef<HTMLDivElement>(null),
    "p2-support": useRef<HTMLDivElement>(null),
    "p2-trash": useRef<HTMLDivElement>(null),
    "p2-dp": useRef<HTMLDivElement>(null),
  };

  /**
   * Gets the screen position for a specific zone
   * @param player - Player key ("p1" or "p2")
   * @param zone - Zone identifier (e.g., "hand-1", "active", "deck")
   * @returns ZonePosition object or null if zone not found
   */
  const getPosition = (player: string, zone: string): ZonePosition | null => {
    const key = `${player}-${zone}` as keyof ZoneRefs;
    const element = zones[key]?.current;

    if (!element) {
      console.warn(`[useZonePositions] Zone not found: ${key}`);
      return null;
    }

    const rect = element.getBoundingClientRect();

    return {
      x: rect.left + rect.width / 2, // Center X
      y: rect.top + rect.height / 2, // Center Y
      width: rect.width,
      height: rect.height,
    };
  };

  return { zones, getPosition };
};
