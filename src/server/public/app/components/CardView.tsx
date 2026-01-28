import { ComponentSize } from "@src/types/ui";
/**
 * CardView - Reusable component for displaying Digimon cards
 * Based on legacy Card.tsx but adapted for DaisyUI styling
 */
import { type MasterCard } from "@db/schema";
import { CardImage } from "./CardImage";
import { CardSpecialty } from "@src/types";

interface CardViewProps {
  card: MasterCard;
  size?: "sm" | "md" | "lg" | "xl";
  onClick?: () => void;
  className?: string;
  showBack?: boolean;
}

const getSpecialtyColor = (specialty: CardSpecialty | null): string => {
  switch (specialty) {
    case CardSpecialty.Fire:
      return "#ef4444"; // red
    case CardSpecialty.Ice:
      return "#06b6d4"; // cyan
    case CardSpecialty.Nature:
      return "#22c55e"; // green
    case CardSpecialty.Darkness:
      return "#8b5cf6"; // purple
    case CardSpecialty.Rare:
      return "#f59e0b"; // amber
    case CardSpecialty.None:
    default:
      return "#6b7280"; // gray
  }
};

const getSizeClasses = (
  size: string = "md",
): { container: string; image: string } => {
  switch (size) {
    case ComponentSize.Sm:
      return { container: "w-16 h-24", image: "h-20" };
    case ComponentSize.Md:
      return { container: "w-32 h-48", image: "h-40" };
    case ComponentSize.Lg:
      return { container: "w-48 h-72", image: "h-60" };
    case ComponentSize.Xl:
      return { container: "w-64 h-96", image: "h-80" };
    default:
      return { container: "w-32 h-48", image: "h-40" };
  }
};

export function CardView({
  card,
  size = ComponentSize.Md,
  onClick,
  className = "",
  showBack = false,
}: CardViewProps) {
  const borderColor = getSpecialtyColor(card.specialty);
  const sizeClasses = getSizeClasses(size);

  if (showBack) {
    return (
      <div
        className={`${sizeClasses.container} rounded-lg overflow-hidden shadow-lg ${
          onClick ? "cursor-pointer hover:scale-105 transition-transform" : ""
        } ${className}`}
        onClick={onClick}
      >
        <img
          src="/assets/cards/back.png"
          alt="Card Back"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses.container} rounded-lg overflow-hidden shadow-lg bg-base-100 border-4 ${
        onClick ? "cursor-pointer hover:scale-105 transition-transform" : ""
      } ${className}`}
      style={{ borderColor }}
      onClick={onClick}
    >
      {/* Card Header */}
      <div
        className="px-2 py-1 text-white text-xs font-bold truncate text-center"
        style={{ backgroundColor: borderColor }}
      >
        {card.name}
      </div>

      {/* Card Image Area */}
      <div
        className="relative bg-base-200 flex items-center justify-center"
        style={{ height: sizeClasses.image }}
      >
        <CardImage card={card} size={size} className="max-w-full max-h-full" />
      </div>
    </div>
  );
}
