/**
 * HandArea - Compact hand display with 4 card slots
 */
import React from "react";
import { Card } from "./Card";
import type { CardData } from "./Card";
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
    <div className={`hand-area-compact ${isMyHand ? "my-hand" : "opponent-hand"}`}>
      {/* Left Info - Deck */}
      <div className="info-compact">
        <div className="info-value">{deckCount}</div>
        <div className="info-label">Deck</div>
      </div>

      {/* Card Slots */}
      <div className="card-slots-compact">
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
              size="medium"
            />
          );
        })}
      </div>

      {/* Middle Info - Win Stars */}
      <div className="win-indicator-compact">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`win-star ${i <= winCount ? "active" : ""}`}>
            ★
          </span>
        ))}
      </div>

      {/* Right Info - Trash */}
      <div className="info-compact">
        <div className="info-value">{trashCount}</div>
        <div className="info-label">Trash</div>
      </div>
    </div>
  );
};
