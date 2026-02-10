/**
 * CardImage - Component for displaying card images with badges and icons
 * Implements the logic from legacy Card.ts for badge and icon display
 */
import { type MasterCard } from "@db/schema";

interface CardImageProps {
  card: MasterCard;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

/**
 * Determines the rank badge to display
 * - Options: no badge
 * - Partners: "Rp" badge
 * - Regular cards: level-based badge (R, C, U, A)
 */
const getRankBadgePath = (card: MasterCard): string | null => {
  // Options have no rank badge
  if (card.type === "option") {
    return null;
  }

  // Partner cards show "Rp" badge
  if (card.isPartner) {
    return "/assets/images/icons/badge-rp.svg";
  }

  // Regular cards use level as rank
  switch (card.level?.toUpperCase()) {
    case "R":
      return "/assets/images/icons/badge-r.svg";
    case "C":
      return "/assets/images/icons/badge-c.svg";
    case "U":
      return "/assets/images/icons/badge-u.svg";
    case "A":
      return "/assets/images/icons/badge-a.svg";
    default:
      return null;
  }
};

/**
 * Checks if a card is a Digivolve option card
 */
const isDigivolveOption = (card: MasterCard): boolean => {
  return (
    card.type === "option" && card.name.toLowerCase().includes("digivolve")
  );
};

/**
 * Determines the modifier icon to display
 * - Digivolve options: digivolve icon
 * - Regular options: option icon
 * - Digimon cards: specialty icon (fire, ice, nature, darkness, rare)
 */
const getModifierIconPath = (card: MasterCard): string | null => {
  // Check for digivolve option first
  if (isDigivolveOption(card)) {
    return "/assets/images/icons/icon-digivolve.svg";
  }

  // Option cards (non-digivolve) show option icon
  if (card.type === "option") {
    return "/assets/images/icons/icon-option.svg";
  }

  // Digimon cards use specialty icon
  switch (card.specialty?.toLowerCase()) {
    case "fire":
      return "/assets/images/icons/icon-fire.svg";
    case "ice":
      return "/assets/images/icons/icon-ice.svg";
    case "nature":
      return "/assets/images/icons/icon-nature.svg";
    case "dark":
    case "darkness":
      return "/assets/images/icons/icon-darkness.svg";
    case "rare":
      return "/assets/images/icons/icon-rare.svg";
    default:
      return null;
  }
};

/**
 * Size mapping for badges and icons based on card size
 */
const getIconSize = (size: string = "md"): { badge: string; icon: string } => {
  switch (size) {
    case "sm":
      return { badge: "w-4 h-4", icon: "w-3 h-3" };
    case "md":
      return { badge: "w-6 h-6", icon: "w-5 h-5" };
    case "lg":
      return { badge: "w-8 h-8", icon: "w-6 h-6" };
    case "xl":
      return { badge: "w-10 h-10", icon: "w-8 h-8" };
    default:
      return { badge: "w-6 h-6", icon: "w-5 h-5" };
  }
};

/**
 * CardImage component
 * Displays a card image with rank badge (top-left) and modifier icon (top-right)
 */
export function CardImage({
  card,
  size = "md",
  className = "",
}: CardImageProps) {
  const rankBadgePath = getRankBadgePath(card);
  const modifierIconPath = getModifierIconPath(card);
  const iconSizes = getIconSize(size);

  return (
    <div className={`relative ${className}`}>
      {/* Main card image */}
      <img
        src={`/assets/images/cards/${card.number.toString().padStart(3, "0")}.png`}
        alt={card.name}
        className="w-full h-full object-contain"
        onError={(e) => {
          e.currentTarget.src = "/assets/images/cards/back.png";
        }}
      />

      {/* Rank badge (top-left) */}
      {rankBadgePath && (
        <div className="absolute top-1 left-1">
          <img
            src={rankBadgePath}
            alt="Rank badge"
            className={iconSizes.badge}
          />
        </div>
      )}

      {/* Modifier icon (top-right) */}
      {modifierIconPath && (
        <div className="absolute top-1 right-1">
          <img
            src={modifierIconPath}
            alt="Modifier icon"
            className={iconSizes.icon}
          />
        </div>
      )}
    </div>
  );
}
