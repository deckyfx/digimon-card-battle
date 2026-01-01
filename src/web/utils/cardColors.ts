/**
 * Card color utilities based on specialty and type
 * Shared between CLI and web clients
 */
import type { Specialty } from "../../system/types";

/**
 * Maps specialty to Ink terminal color name (for CLI client)
 */
export function getSpecialtyTerminalColor(specialty?: Specialty | string | null): string {
  if (!specialty || specialty === "") return "white";
  switch (specialty) {
    case "Fire":
      return "red";
    case "Ice":
      return "cyan";
    case "Nature":
      return "green";
    case "Darkness":
      return "magenta";
    case "Rare":
      return "yellow";
    default:
      return "white";
  }
}

/**
 * Maps specialty to CSS hex color value (for web client)
 */
export function getSpecialtyColor(specialty?: Specialty | string): string {
  switch (specialty) {
    case "Fire":
      return "#ef4444"; // Red
    case "Ice":
      return "#3b82f6"; // Blue
    case "Nature":
      return "#22c55e"; // Green
    case "Darkness":
      return "#4b5563"; // Dark gray
    case "Rare":
      return "#eab308"; // Yellow
    default:
      return "#6b7280"; // Muted gray
  }
}

/**
 * Maps specialty to Tailwind color class
 */
export function getSpecialtyColorClass(specialty?: Specialty | string): string {
  switch (specialty) {
    case "Fire":
      return "border-red-500";
    case "Ice":
      return "border-blue-500";
    case "Nature":
      return "border-green-500";
    case "Darkness":
      return "border-gray-600";
    case "Rare":
      return "border-yellow-500";
    default:
      return "border-gray-500";
  }
}

/**
 * Gets card border color based on type and specialty
 * Used for both digimon and option cards
 */
export function getCardBorderColor(type: string, specialty?: string, isDigivolveOption?: boolean): string {
  if (type === "option") {
    return isDigivolveOption ? "#eab308" : "#9ca3af"; // Gold for digivolve, silver for normal
  }

  // Digimon cards - color based on specialty
  return getSpecialtyColor(specialty);
}
