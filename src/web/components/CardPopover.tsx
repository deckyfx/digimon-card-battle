/**
 * CardPopover - Displays detailed card information on hover
 */
import React from "react";
import type { CardData } from "./Card";
import "./CardPopover.css";

interface CardPopoverProps {
  card?: CardData;
  imageOnly?: boolean; // For DP and trash - only show large image
  position: { x: number; y: number };
}

const getBadgeImage = (card: CardData): string => {
  if (card.type === "option") {
    if (card.name.toLowerCase().includes("digivolve")) {
      return "/images/badges/badge-digivolve.svg";
    }
    return "/images/badges/badge-option.svg";
  }

  const levelUpper = card.level?.toUpperCase();
  if (levelUpper === "R" && card.name.toLowerCase().includes("partner")) {
    return "/images/badges/badge-rp.svg";
  }

  switch (levelUpper) {
    case "R":
      return "/images/badges/badge-r.svg";
    case "C":
      return "/images/badges/badge-c.svg";
    case "U":
      return "/images/badges/badge-u.svg";
    default:
      return "/images/badges/badge-option.svg";
  }
};

const getSpecialtyIcon = (specialty?: string): string | null => {
  if (!specialty) return null;

  const specialtyLower = specialty.toLowerCase();
  switch (specialtyLower) {
    case "fire":
      return "/images/icons/specialty-fire.svg";
    case "ice":
      return "/images/icons/specialty-ice.svg";
    case "nature":
      return "/images/icons/specialty-nature.svg";
    case "rare":
      return "/images/icons/specialty-rare.svg";
    case "darkness":
      return "/images/icons/specialty-darkness.svg";
    default:
      return null;
  }
};

export const CardPopover: React.FC<CardPopoverProps> = ({
  card,
  imageOnly = false,
  position,
}) => {
  if (!card) return null;

  return (
    <div
      className="card-popover"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
    >
      {imageOnly ? (
        // DP and Trash: Just show larger image
        <div className="popover-image-only">
          <img
            src={`/images/cards/${card.id}.png`}
            alt={card.name}
            className="popover-card-image"
            onError={(e) => {
              e.currentTarget.src = "/images/cards/placeholder.png";
            }}
          />
        </div>
      ) : (
        // Hand, Support, Active: Show all details
        <div className="popover-detailed">
          {/* Card Image with Badges */}
          <div className="popover-image-section">
            <img
              src={`/images/cards/${card.id}.png`}
              alt={card.name}
              className="popover-card-image"
              onError={(e) => {
                e.currentTarget.src = "/images/cards/placeholder.png";
              }}
            />
            {/* Level Badge - Top Left */}
            <img
              src={getBadgeImage(card)}
              alt="badge"
              className="popover-badge"
            />
            {/* Specialty Icon - Top Right */}
            {card.specialty && getSpecialtyIcon(card.specialty) && (
              <img
                src={getSpecialtyIcon(card.specialty)!}
                alt={card.specialty}
                className="popover-specialty-icon"
              />
            )}
          </div>

          {/* Card Details */}
          <div className="popover-details-section">
            <div className="popover-header">
              <h3 className="popover-card-name">{card.name}</h3>
            </div>

            {card.type === "option" ? (
              // Option Card Details
              <div className="popover-stats">
                <div className="stat-row">
                  <span className="stat-label">Type:</span>
                  <span className="stat-value">Option</span>
                </div>
                {card.support && (
                  <div className="stat-row support-effect">
                    <span className="stat-label">Support Effect:</span>
                    <span className="stat-value">{card.support}</span>
                  </div>
                )}
              </div>
            ) : (
              // Digimon Card Details
              <div className="popover-stats">
                <div className="popover-stats-main">
                  {/* Left: HP and Attacks - 2x2 Grid */}
                  <div className="popover-stats-grid">
                    <div className="stat-icon-row">
                      <img src="/images/icons/stat-hp.svg" alt="HP" className="stat-icon" />
                      <span className="stat-value hp">{card.hp || 0}</span>
                    </div>
                    <div className="stat-icon-row">
                      <img src="/images/icons/attack-circle.svg" alt="Circle" className="stat-icon" />
                      <span className="stat-value power-c">{card.cPow || 0}</span>
                    </div>
                    <div className="stat-icon-row">
                      <img src="/images/icons/attack-triangle.svg" alt="Triangle" className="stat-icon" />
                      <span className="stat-value power-t">{card.tPow || 0}</span>
                    </div>
                    <div className="stat-icon-row">
                      <img src="/images/icons/attack-cross.svg" alt="Cross" className="stat-icon" />
                      <span className="stat-value power-x">{card.xPow || 0}</span>
                    </div>
                  </div>

                  {/* Right: DP Info */}
                  {card.dpb !== undefined && card.dpr !== undefined && (
                    <div className="popover-dp-section">
                      <div className="dp-label">DP</div>
                      <div className="dp-required">{card.dpr}</div>
                      <div className="dp-bonus">+{card.dpb}</div>
                    </div>
                  )}
                </div>

                {/* X Effect */}
                {card.xEffect && card.xEffect !== "None" && (
                  <div className="stat-row x-effect">
                    <span className="stat-label">X Effect:</span>
                    <span className="stat-value">{card.xEffect}</span>
                  </div>
                )}

                {/* Support Effect */}
                {card.support && (
                  <div className="stat-row support-effect">
                    <span className="stat-label">Support Effect:</span>
                    <span className="stat-value">{card.support}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
