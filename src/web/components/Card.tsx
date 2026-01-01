/**
 * Card - Digimon card component with flip animation and comprehensive animation system
 *
 * Animation Types:
 * - flip: Card flip from back to front (automatic based on isHidden)
 * - move: Card movement between zones (deck → hand, hand → active, etc.)
 * - shine: Highlight/shine effect for selection or special states
 * - blink: Flash/blink effect for notifications
 * - attack: Attack animation when card attacks
 * - attacked: Damage taken animation
 */
import React, { useState, useEffect } from "react";
import "./Card.css";
import "./CardAnimations.css";

export interface CardData {
  number?: string;
  type: string;
  name: string;
  level?: string;
  specialty?: string;
  hp?: number;
  dpr?: number;
  dpb?: number;
  cAttack?: string;
  cPow?: number;
  tAttack?: string;
  tPow?: number;
  xAttack?: string;
  xPow?: number;
  xEffect?: string;
  support?: string;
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
  slot: number;
  isHidden?: boolean;
  isClickable?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
  className?: string;
  animation?: CardAnimation;
  onAnimationEnd?: () => void;
}

const getSpecialtyColor = (specialty?: string): string => {
  if (!specialty) return "#6b7280"; // gray
  switch (specialty) {
    case "Fire":
      return "#ef4444"; // red
    case "Ice":
      return "#06b6d4"; // cyan
    case "Nature":
      return "#22c55e"; // green
    case "Darkness":
      return "#a855f7"; // magenta/purple
    case "Rare":
      return "#eab308"; // yellow
    default:
      return "#6b7280"; // gray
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
  const isOption = card?.type === "option";
  const borderColor = isValidCard
    ? isOption
      ? "#6b7280"
      : getSpecialtyColor(card.specialty)
    : "#374151";

  const cardLevel = card?.level && !isOption ? `[${card.level}] ` : "";

  // Build animation class names
  const animationClasses = currentAnimation
    ? `card-${currentAnimation}`
    : "";

  return (
    <div
      className={`card-container ${className} ${
        isClickable ? "cursor-pointer hover:scale-105" : ""
      } ${isSelected ? "ring-4 ring-yellow-400" : ""} ${animationClasses}`}
      onClick={handleClick}
      onAnimationEnd={handleAnimationEnd}
      style={{
        borderColor: borderColor,
      }}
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
        <div className="card-face card-front" style={{ borderColor }}>
          {isValidCard ? (
            <>
              {/* Card Header */}
              <div className="card-header" style={{ backgroundColor: borderColor }}>
                <span className="card-title">
                  {cardLevel}
                  {card.name.substring(0, 20)}
                </span>
              </div>

              {/* Card Body */}
              <div className="card-body">
                {isOption ? (
                  /* Option Card */
                  <>
                    <div className="card-type-label">Option Card</div>
                    <div className="card-section">
                      <div className="section-label">Support Effect:</div>
                      <div className="support-text">
                        {card.support?.substring(0, 60) || "None"}
                      </div>
                    </div>
                  </>
                ) : (
                  /* Digimon Card */
                  <>
                    {/* Stats Grid */}
                    <div className="stats-grid">
                      <div className="stat-item">
                        <span className="stat-label">HP:</span>
                        <span className="stat-value">{card.hp || 0}</span>
                      </div>
                      <div className="stat-item">
                        <span className="attack-icon circle">○</span>
                        <span className="stat-value">{card.cPow || 0}</span>
                      </div>
                      <div className="stat-item">
                        <span className="attack-icon triangle">△</span>
                        <span className="stat-value">{card.tPow || 0}</span>
                      </div>
                      <div className="stat-item">
                        <span className="attack-icon cross">✕</span>
                        <span className="stat-value">{card.xPow || 0}</span>
                      </div>
                    </div>

                    {/* X Effect */}
                    {card.xEffect && card.xEffect !== "None" && (
                      <div className="card-section x-effect">
                        <div className="section-label">
                          <span className="attack-icon cross">✕</span> Effect:
                        </div>
                        <div className="effect-text">{card.xEffect.substring(0, 40)}</div>
                      </div>
                    )}

                    {/* DP Info */}
                    <div className="card-section dp-info">
                      <span className="dp-label">DP:</span>
                      <span className="dp-value">
                        {card.dpr || 0} (+{card.dpb || 0})
                      </span>
                    </div>

                    {/* Support Effect */}
                    <div className="card-section">
                      <div className="section-label">Support:</div>
                      <div className="support-text">
                        {card.support?.substring(0, 50) || "None"}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            /* Empty Slot */
            <div className="card-empty">
              <div className="empty-text">Slot {slot}</div>
              <div className="empty-subtext">Empty</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
