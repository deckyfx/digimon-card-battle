import React from "react";
import { getImageUrl, type Card } from "../api";
import { isDigivolveOptionCard } from "../../system/PartnerConfig";

/**
 * Card border colors based on type and specialty:
 * - Fire digimon: Red
 * - Ice digimon: Blue
 * - Nature digimon: Green
 * - Darkness digimon: Dark gray/black
 * - Rare digimon: Yellow
 * - Digivolve option (293-300): Gold
 * - Regular option: Silver
 */

export interface CardFrameProps {
  /** The card data to display */
  card: Card;
  /** Optional size variant */
  size?: "sm" | "md" | "lg" | "xl";
  /** Optional additional CSS classes */
  className?: string;
  /** Show placeholder when no image */
  showPlaceholder?: boolean;
  /** Click handler */
  onClick?: () => void;
  /** Mouse enter handler */
  onMouseEnter?: (e: React.MouseEvent) => void;
  /** Mouse move handler */
  onMouseMove?: (e: React.MouseEvent) => void;
  /** Mouse leave handler */
  onMouseLeave?: () => void;
  /** Children to render as overlay (e.g., delete button) */
  children?: React.ReactNode;
}

/**
 * Determines if an option card is a digivolve card based on card ID config
 */
function isDigivolveOption(card: Card): boolean {
  return card.type === "option" && isDigivolveOptionCard(card.number);
}

/**
 * Gets the border color class based on card type and specialty
 */
function getBorderColorClass(card: Card): string {
  if (card.type === "option") {
    return isDigivolveOption(card) ? "border-digivolve" : "border-option";
  }

  // Digimon cards - color based on specialty
  switch (card.specialty) {
    case "Fire":
      return "border-fire";
    case "Ice":
      return "border-ice";
    case "Nature":
      return "border-nature";
    case "Darkness":
      return "border-darkness";
    case "Rare":
      return "border-rare";
    default:
      return "border-muted";
  }
}

/**
 * Gets the rarity indicator text and color based on card properties
 */
function getLevelIndicator(card: Card): string {
  // Partner cards show "Rp" in silver
  if (card.isPartner) {
    return "Rp";
  }
  return card.level;
}

/**
 * Size classes for different variants
 * Use null/undefined for flexible sizing via className
 */
const sizeClasses: Record<string, string> = {
  sm: "w-12 h-16",
  md: "w-20 h-28",
  lg: "w-28 h-40",
  xl: "w-36 h-52",
};

/**
 * Border width classes for different sizes
 */
const borderClasses: Record<string, string> = {
  sm: "border-2",
  md: "border-2",
  lg: "border-4",
  xl: "border-4",
};

/**
 * Reusable card frame component with colored border based on card type/specialty
 */
export function CardFrame({
  card,
  size,
  className = "",
  showPlaceholder = true,
  onClick,
  onMouseEnter,
  onMouseMove,
  onMouseLeave,
  children,
}: CardFrameProps) {
  const borderColor = getBorderColorClass(card);
  const level = getLevelIndicator(card);
  // Only apply fixed size classes if size is explicitly provided
  const sizeClass = size ? sizeClasses[size] : "";
  const borderWidth = size ? borderClasses[size] : "border-2";

  const containerClasses = [
    "relative",
    "rounded-lg",
    "overflow-hidden",
    "bg-muted",
    borderWidth,
    borderColor,
    sizeClass,
    onClick ? "cursor-pointer" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={containerClasses}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      {card.imgSrc ? (
        <img
          src={getImageUrl(card.imgSrc)}
          alt={card.name}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : showPlaceholder ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-1">
          <span className="text-muted-foreground text-xs">#{card.number}</span>
          <span className="font-medium text-xs truncate w-full">
            {card.name}
          </span>
        </div>
      ) : null}

      {/* Rarity Indicator - Top Right Corner (only for regular size, not small icons) */}
      {size !== "sm" && (
        <div
          className="absolute top-0 right-0.5 z-10"
          style={{ marginTop: -5 }}
        >
          <span className={`text-white-400 text-lg font-medium inline-block`}>
            {level}
          </span>
        </div>
      )}

      {children}
    </div>
  );
}

/**
 * Compact card icon variant for lists and small displays
 */
export interface CardIconProps {
  card: Card;
  className?: string;
  onClick?: () => void;
}

export function CardIcon({ card, className = "", onClick }: CardIconProps) {
  return (
    <CardFrame
      card={card}
      size="sm"
      className={className}
      onClick={onClick}
      showPlaceholder={true}
    />
  );
}

/**
 * Export utility function for external use
 */
export { isDigivolveOption, getBorderColorClass };
