/**
 * Card - Simple Digimon card component with name, image, and badge
 */
import React, { useState, useEffect } from "react";
import { getCardBorderColor } from "../utils/cardColors";
import "./Card.css";
import "./CardAnimations.css";

export interface CardData {
  id: string; // Card no (string)
  type: string;
  name: string;
  level?: string;
  specialty?: string;
  hp?: number;
  cPow?: number;
  tPow?: number;
  xPow?: number;
  xEffect?: string;
  support?: string;
  dpb?: number;
  dpr?: number;
}

export type CardAnimation =
  | "flip"
  | "move-deck-to-hand"
  | "move-hand-to-active"
  | "move-hand-to-dp"
  | "move-hand-to-trash"
  | "move-active-to-trash"
  | "shine"
  | "shine-loop"
  | "blink"
  | "blink-loop"
  | "blink-red"
  | "blink-green"
  | "blink-yellow"
  | "attack"
  | "attack-circle"
  | "attack-triangle"
  | "attack-cross"
  | "attacked"
  | "attacked-severe"
  | "pulse"
  | "glow"
  | "shake"
  | "bounce"
  | "rotate"
  | null;

interface CardProps {
  card?: CardData;
  slot?: number;
  isHidden?: boolean;
  isClickable?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
  className?: string;
  animation?: CardAnimation;
  onAnimationEnd?: () => void;
  size?: "small" | "medium" | "large";
}

const getBadgeImage = (card: CardData): string => {
  if (card.type === "option") {
    // Check if it's a digivolve option
    if (card.name.toLowerCase().includes("digivolve")) {
      return "/images/badges/badge-digivolve.svg";
    }
    // Normal options use transparent badge
    return "/images/badges/badge-option.svg";
  }

  // Check for Rookie Partner
  const levelUpper = card.level?.toUpperCase();
  if (levelUpper === "R" && card.name.toLowerCase().includes("partner")) {
    return "/images/badges/badge-rp.svg";
  }

  // Regular digimon levels (server sends C, R, U)
  switch (levelUpper) {
    case "R":
      return "/images/badges/badge-r.svg";
    case "C":
      return "/images/badges/badge-c.svg";
    case "U":
      return "/images/badges/badge-u.svg";
    default:
      // Use transparent badge for unknown levels
      return "/images/badges/badge-option.svg";
  }
};

export const Card: React.FC<CardProps> = ({
  card,
  slot,
  isHidden = false,
  isClickable = false,
  isSelected = false,
  onClick,
  className = "",
  animation = null,
  onAnimationEnd,
  size = "medium",
}) => {
  const [isFlipped, setIsFlipped] = useState(!isHidden);
  const [currentAnimation, setCurrentAnimation] = useState<CardAnimation>(animation);

  const handleClick = () => {
    if (isClickable && onClick) {
      onClick();
    }
  };

  const handleAnimationEnd = () => {
    setCurrentAnimation(null);
    if (onAnimationEnd) {
      onAnimationEnd();
    }
  };

  // Flip card when isHidden changes
  useEffect(() => {
    if (!isHidden && !isFlipped) {
      // Trigger flip animation
      setTimeout(() => setIsFlipped(true), 100);
    } else if (isHidden && isFlipped) {
      setIsFlipped(false);
    }
  }, [isHidden, isFlipped]);

  // Update animation when prop changes
  useEffect(() => {
    setCurrentAnimation(animation);
  }, [animation]);

  const isValidCard = card && card.name;

  // Get specialty color for border
  const borderColor = card ? getCardBorderColor(
    card.type,
    card.specialty,
    card.name?.toLowerCase().includes("digivolve")
  ) : "#6b7280";

  // Build animation class names
  const animationClasses = currentAnimation ? `card-${currentAnimation}` : "";

  return (
    <div
      className={`card-simple ${size} ${className} ${
        isClickable ? "clickable" : ""
      } ${isSelected ? "selected" : ""} ${animationClasses}`}
      onClick={handleClick}
      onAnimationEnd={handleAnimationEnd}
    >
      <div className={`card ${isFlipped ? "flipped" : ""}`}>
        {/* Card Back */}
        <div className="card-face card-back">
          <div className="card-back-pattern">
            <div className="card-back-logo">🂠</div>
            <div className="card-back-text">DIGIMON</div>
          </div>
        </div>

        {/* Card Front */}
        <div
          className="card-face card-front"
          style={{ borderColor }}
        >
          {isValidCard ? (
            <>
              {/* Card Name Header */}
              <div
                className="card-name"
                style={{ backgroundColor: borderColor }}
              >
                {card.name.substring(0, 15)}
              </div>

              {/* Card Image Area */}
              <div className="card-image">
                {/* Badge (top-left corner) - always rendered, may be transparent */}
                <img
                  src={getBadgeImage(card)}
                  alt="badge"
                  className="card-badge"
                />

                {/* Card Illustration */}
                <img
                  src={`/images/cards/${card.id}.png`}
                  alt={card.name}
                  className="card-illust"
                  onError={(e) => {
                    // Fallback to a placeholder if image doesn't exist
                    e.currentTarget.src = "/images/cards/placeholder.png";
                  }}
                />
              </div>
            </>
          ) : (
            /* Empty Slot */
            <div className="card-empty">
              <div className="empty-text">Slot {slot || "?"}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
