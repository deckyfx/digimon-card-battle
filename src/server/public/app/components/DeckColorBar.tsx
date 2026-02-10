/**
 * DeckColorBar - Reusable component for displaying deck color distribution
 * Shows a horizontal bar with segments representing card specialty distribution
 */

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

const getSpecialtyColor = (specialty: string): string => {
  switch (specialty.toLowerCase()) {
    case "fire":
      return "#ef4444"; // red
    case "ice":
      return "#06b6d4"; // cyan
    case "nature":
      return "#22c55e"; // green
    case "darkness":
      return "#8b5cf6"; // purple
    case "rare":
      return "#f59e0b"; // amber
    default:
      return "#6b7280"; // gray
  }
};

export function DeckColorBar({
  stats,
  totalCards,
  height = "h-4",
  className = "",
}: DeckColorBarProps) {
  // Build color segments array
  const segments: { specialty: string; count: number; color: string }[] = [];

  if (stats.fireCount && stats.fireCount > 0) {
    segments.push({
      specialty: "Fire",
      count: stats.fireCount,
      color: getSpecialtyColor("fire"),
    });
  }

  if (stats.iceCount && stats.iceCount > 0) {
    segments.push({
      specialty: "Ice",
      count: stats.iceCount,
      color: getSpecialtyColor("ice"),
    });
  }

  if (stats.natureCount && stats.natureCount > 0) {
    segments.push({
      specialty: "Nature",
      count: stats.natureCount,
      color: getSpecialtyColor("nature"),
    });
  }

  if (stats.darknessCount && stats.darknessCount > 0) {
    segments.push({
      specialty: "Darkness",
      count: stats.darknessCount,
      color: getSpecialtyColor("darkness"),
    });
  }

  if (stats.rareCount && stats.rareCount > 0) {
    segments.push({
      specialty: "Rare",
      count: stats.rareCount,
      color: getSpecialtyColor("rare"),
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
