import { ComponentSize } from "@src/types/ui";
/**
 * CardImage - Component for displaying card images with badges and icons
 * Implements the logic from legacy Card.ts for badge and icon display
 */
import { type MasterCard } from "@db/schema";
import { isDigivolveOptionCard } from "@src/system/PartnerConfig";
import { CardLevel, CardSpecialty, CardType } from "@src/types";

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
  if (card.type === CardType.Option) {
    return null;
  }

  // Partner cards show "Rp" badge
  if (card.isPartner) {
    return "/assets/icons/badge-rp.svg";
  }

  switch (card.level) {
    case CardLevel.None:
    case CardLevel.R:
      return "assets/icons/badge-r.svg";
    case CardLevel.C:
      return "assets/icons/badge-c.svg";
    case CardLevel.U:
      return "assets/icons/badge-u.svg";
    case CardLevel.A:
      return "assets/icons/badge-a.svg";
    default:
      throw new Error(`Invalid Card Level: ${card.level satisfies never}`);
  }
};

/**
 * Determines the modifier icon to display
 * - Digivolve options: digivolve icon
 * - Regular options: option icon
 * - Digimon cards: specialty icon (fire, ice, nature, darkness, rare)
 */
const getModifierIconPath = (card: MasterCard): string | null => {
  // Check for digivolve option first
  if (isDigivolveOptionCard(card.number)) {
    return "/assets/icons/icon-digivolve.svg";
  }

  // Option cards (non-digivolve) show option icon
  if (card.type === CardType.Option) {
    return "/assets/icons/icon-option.svg";
  }

  // Digimon cards use specialty icon
  switch (card.specialty) {
    case CardSpecialty.None:
    case CardSpecialty.Fire:
      return "assets/icons/icon-fire.svg";
    case CardSpecialty.Ice:
      return "assets/icons/icon-ice.svg";
    case CardSpecialty.Nature:
      return "assets/icons/icon-nature.svg";
    case CardSpecialty.Darkness:
      return "assets/icons/icon-darkness.svg";
    case CardSpecialty.Rare:
      return "assets/icons/icon-rare.svg";
    default:
      throw new Error(
        `Invalid Card Speciality: ${card.specialty satisfies never}`,
      );
  }
};

/**
 * Size mapping for badges and icons based on card size
 */
const getIconSize = (size: string = "md"): { badge: string; icon: string } => {
  switch (size) {
    case ComponentSize.Sm:
      return { badge: "w-4 h-4", icon: "w-3 h-3" };
    case ComponentSize.Md:
      return { badge: "w-6 h-6", icon: "w-5 h-5" };
    case ComponentSize.Lg:
      return { badge: "w-8 h-8", icon: "w-6 h-6" };
    case ComponentSize.Xl:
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
  size = ComponentSize.Md,
  className = "",
}: CardImageProps) {
  const rankBadgePath = getRankBadgePath(card);
  const modifierIconPath = getModifierIconPath(card);
  const iconSizes = getIconSize(size);

  return (
    <div className={`relative ${className}`}>
      {/* Main card image */}
      <img
        src={`/assets/cards/${card.number.toString().padStart(3, "0")}.png`}
        alt={card.name}
        className="w-full h-full object-contain"
        onError={(e) => {
          e.currentTarget.src = "/assets/cards/back.png";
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
