/**
 * DeckColorBar - Reusable component for displaying deck color distribution
 * Shows a horizontal bar with segments representing card specialty distribution
 */

import { CardSpecialty, type CardSpecialty as CardSpecialtyType } from "@src/types";

interface DeckColorBarProps {
  /**
   * Specialty distribution stats
   */
  stats: {
    fireCount?: number;
    iceCount?: number;
    natureCount?: number;
    darknessCount?: number;
    rareCount?: number;
  };
  /**
   * Total cards in the deck (for percentage calculation)
   */
  totalCards: number;
  /**
   * Height of the color bar
   */
  height?: string;
  /**
   * Additional CSS classes
   */
  className?: string;
}

const getSpecialtyColor = (specialty: CardSpecialtyType): string => {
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
      return "#6b7280"; // gray
    default:
      throw new Error(`Invalid Card Specialty: ${specialty satisfies never}`);
  }
};

export function DeckColorBar({
  stats,
  totalCards,
  height = "h-4",
  className = "",
}: DeckColorBarProps) {
  // Build color segments array
  const segments: { specialty: CardSpecialtyType; count: number; color: string }[] = [];

  if (stats.fireCount && stats.fireCount > 0) {
    segments.push({
      specialty: CardSpecialty.Fire,
      count: stats.fireCount,
      color: getSpecialtyColor(CardSpecialty.Fire),
    });
  }

  if (stats.iceCount && stats.iceCount > 0) {
    segments.push({
      specialty: CardSpecialty.Ice,
      count: stats.iceCount,
      color: getSpecialtyColor(CardSpecialty.Ice),
    });
  }

  if (stats.natureCount && stats.natureCount > 0) {
    segments.push({
      specialty: CardSpecialty.Nature,
      count: stats.natureCount,
      color: getSpecialtyColor(CardSpecialty.Nature),
    });
  }

  if (stats.darknessCount && stats.darknessCount > 0) {
    segments.push({
      specialty: CardSpecialty.Darkness,
      count: stats.darknessCount,
      color: getSpecialtyColor(CardSpecialty.Darkness),
    });
  }

  if (stats.rareCount && stats.rareCount > 0) {
    segments.push({
      specialty: CardSpecialty.Rare,
      count: stats.rareCount,
      color: getSpecialtyColor(CardSpecialty.Rare),
    });
  }

  // If no cards, show empty bar
  if (totalCards === 0 || segments.length === 0) {
    return (
      <div className={`${height} bg-base-300 rounded-full ${className}`}></div>
    );
  }

  return (
    <div className={`flex ${height} rounded-full overflow-hidden ${className}`}>
      {segments.map((segment, index) => {
        const percentage = (segment.count / totalCards) * 100;
        return (
          <div
            key={index}
            style={{
              backgroundColor: segment.color,
              width: `${percentage}%`,
            }}
            className="transition-all duration-300 hover:opacity-80"
            title={`${segment.specialty}: ${segment.count} (${percentage.toFixed(1)}%)`}
          />
        );
      })}
    </div>
  );
}
