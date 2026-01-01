/**
 * Card - Simple Digimon card component with name, image, and badge
 */
import React, { useState, useEffect, useRef } from "react";
import { getCardBorderColor } from "../utils/cardColors";
import { CardPopover } from "./CardPopover";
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
  faceDown?: boolean; // Server-controlled: true = show as face-down card back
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
  showPopover?: boolean; // Enable popover on hover
  popoverImageOnly?: boolean; // Show only image in popover (for DP/Trash)
  onPopoverVisibilityChange?: (visible: boolean) => void; // Notify parent of popover state
  selectionBadge?: string | null; // Selection badge image URL (e.g., OK badge for pick prompt)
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
  showPopover = false,
  popoverImageOnly = false,
  onPopoverVisibilityChange,
  selectionBadge = null,
}) => {
  // Card should be face-down if: 1) isHidden prop is true, OR 2) card.faceDown is true
  const shouldBeFaceDown = isHidden || (card?.faceDown === true);
  const [isFlipped, setIsFlipped] = useState(!shouldBeFaceDown);
  const [currentAnimation, setCurrentAnimation] = useState<CardAnimation>(animation);
  const [showShine, setShowShine] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);

  const handleClick = () => {
    if (isClickable && onClick) {
      onClick();
    }
  };

  const handleMouseEnter = (e: React.MouseEvent) => {
    if (!showPopover || !card || shouldBeFaceDown) return; // Don't show popover for face-down cards

    const rect = cardRef.current?.getBoundingClientRect();
    if (rect) {
      // Position popover to the right of the card, or left if too close to right edge
      const spaceOnRight = window.innerWidth - rect.right;
      const popoverWidth = popoverImageOnly ? 270 : 620;

      let x = rect.right + 10;
      const popoverHeight = popoverImageOnly ? 370 : 320;

      // Center popover vertically relative to card, then adjust if needed
      let y = rect.top + (rect.height / 2) - (popoverHeight / 2);

      if (spaceOnRight < popoverWidth) {
        // Show on left instead
        x = rect.left - popoverWidth - 10;
      }

      // Ensure popover stays within viewport bounds
      if (y < 10) {
        y = 10;
      }
      if (y + popoverHeight > window.innerHeight) {
        y = window.innerHeight - popoverHeight - 10;
      }

      setPopoverPosition({ x, y });
      setIsHovering(true);
      onPopoverVisibilityChange?.(true);
    }
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    onPopoverVisibilityChange?.(false);
  };

  const handleAnimationEnd = () => {
    setCurrentAnimation(null);
    if (onAnimationEnd) {
      onAnimationEnd();
    }
  };

  // Flip card when shouldBeFaceDown changes
  useEffect(() => {
    if (!shouldBeFaceDown && !isFlipped) {
      // Trigger flip animation
      setTimeout(() => setIsFlipped(true), 100);
    } else if (shouldBeFaceDown && isFlipped) {
      setIsFlipped(false);
    }
  }, [shouldBeFaceDown, isFlipped]);

  // Update animation when prop changes
  useEffect(() => {
    setCurrentAnimation(animation);
  }, [animation]);

  const isValidCard = card && card.name;

  // Random shine effect on face-up cards
  useEffect(() => {
    if (!isFlipped || shouldBeFaceDown || !isValidCard) return; // Only shine when face-up and valid card

    const triggerShine = () => {
      setShowShine(true);
      setTimeout(() => setShowShine(false), 800); // Shine duration
    };

    // Random interval between 3-8 seconds
    const scheduleNextShine = () => {
      const delay = 3000 + Math.random() * 5000;
      return setTimeout(triggerShine, delay);
    };

    const timer = scheduleNextShine();

    return () => clearTimeout(timer);
  }, [isFlipped, shouldBeFaceDown, isValidCard, showShine]); // Re-schedule after each shine

  // Get specialty color for border
  const borderColor = card ? getCardBorderColor(
    card.type,
    card.specialty,
    card.name?.toLowerCase().includes("digivolve")
  ) : "#6b7280";

  // Build animation class names
  const animationClasses = currentAnimation ? `card-${currentAnimation}` : "";

  return (
    <>
      <div
        ref={cardRef}
        className={`card-simple ${size} ${className} ${
          isClickable ? "clickable" : ""
        } ${isSelected ? "selected" : ""} ${animationClasses}`}
        onClick={handleClick}
        onAnimationEnd={handleAnimationEnd}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
      <div className={`card ${isFlipped ? "flipped" : ""}`}>
        {/* Card Back */}
        <div className="card-face card-back">
          <img
            src="/images/cards/back.png"
            alt="Card Back"
            className="card-back-image"
          />
        </div>

        {/* Card Front */}
        <div
          className="card-face card-front"
          style={{ borderColor }}
        >
          {/* Diagonal shine effect */}
          {showShine && <div className="card-shine" />}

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

      {/* Selection Badge (for pick prompts) */}
      {selectionBadge && (
        <img
          src={selectionBadge}
          alt="Select"
          className="card-selection-badge"
        />
      )}
    </div>

    {/* Popover */}
    {isHovering && showPopover && card && (
      <CardPopover
        card={card}
        imageOnly={popoverImageOnly}
        position={popoverPosition}
      />
    )}
  </>
  );
};
