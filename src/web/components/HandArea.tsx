/**
 * HandArea - Displays 4 hand card slots with card details
 */
import React from "react";
import { Card, CardData } from "./Card";
import "./HandArea.css";

interface HandAreaProps {
  cards: Record<number, CardData>;
  isHidden?: boolean;
  isMyHand?: boolean;
  onCardClick?: (slot: number) => void;
  selectedSlot?: number;
  deckCount: number;
  trashCount: number;
  winCount: number;
}

export const HandArea: React.FC<HandAreaProps> = ({
  cards,
  isHidden = false,
  isMyHand = false,
  onCardClick,
  selectedSlot,
  deckCount,
  trashCount,
  winCount,
}) => {
  const handleCardClick = (slot: number) => {
    if (isMyHand && onCardClick) {
      onCardClick(slot);
    }
  };

  return (
    <div className={`hand-area ${isMyHand ? "my-hand" : "opponent-hand"}`}>
      {/* Deck and Trash Counts - Left Side */}
      <div className="hand-info-left">
        <div className="info-box">
          <div className="info-label">Deck</div>
          <div className="info-value">{deckCount}</div>
        </div>
        <div className="info-box">
          <div className="info-label">Trash</div>
          <div className="info-value">{trashCount}</div>
        </div>
      </div>

      {/* Card Slots */}
      <div className="card-slots">
        {[1, 2, 3, 4].map((slot) => {
          const card = cards[slot];
          return (
            <Card
              key={slot}
              card={card}
              slot={slot}
              isHidden={isHidden}
              isClickable={isMyHand && !!card}
              isSelected={selectedSlot === slot}
              onClick={() => handleCardClick(slot)}
              className="hand-card"
            />
          );
        })}
      </div>

      {/* Win Indicator - Right Side */}
      <div className="hand-info-right">
        <div className="win-indicator">
          <div className="win-label">Wins</div>
          <div className="win-stars">
            {[1, 2, 3].map((i) => (
              <span
                key={i}
                className={`win-star ${i <= winCount ? "active" : ""}`}
              >
                ★
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
