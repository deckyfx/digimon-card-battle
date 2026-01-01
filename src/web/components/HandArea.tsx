/**
 * HandArea - Compact hand display with 4 card slots
 */
import React, { useState, useEffect, useRef } from "react";
import { Card } from "./Card";
import type { CardData } from "./Card";
import { CardPopover } from "./CardPopover";
import "./HandArea.css";

interface HandAreaProps {
  cards: Record<number, CardData>;
  isHidden?: boolean;
  isMyHand?: boolean;
  onCardClick?: (slot: number) => void;
  selectedSlot?: number;
  deckCount: number;
  trashCount: number;
  trashTopCardId: string | null;
  winCount: number;
  stateVersion?: number; // Increment when new state arrives to hide popovers
}

export const HandArea: React.FC<HandAreaProps> = ({
  cards,
  isHidden = false,
  isMyHand = false,
  onCardClick,
  selectedSlot,
  deckCount,
  trashCount,
  trashTopCardId,
  winCount,
  stateVersion = 0,
}) => {
  const [hoveringTrash, setHoveringTrash] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const trashRef = useRef<HTMLDivElement>(null);

  const handleCardClick = (slot: number) => {
    if (isMyHand && onCardClick) {
      onCardClick(slot);
    }
  };

  // Hide popover when new state arrives
  useEffect(() => {
    setHoveringTrash(false);
  }, [stateVersion]);

  const handleTrashMouseEnter = () => {
    if (!trashTopCardId) return;

    const rect = trashRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceOnRight = window.innerWidth - rect.right;
      const popoverWidth = 270;

      let x = rect.right + 10;
      const popoverHeight = 370;

      // Center popover vertically relative to block, then adjust if needed
      let y = rect.top + (rect.height / 2) - (popoverHeight / 2);

      if (spaceOnRight < popoverWidth) {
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
      setHoveringTrash(true);
    }
  };

  const handleTrashMouseLeave = () => {
    setHoveringTrash(false);
  };

  // Pile stack - vertical arrangement of deck/trash
  const pileStack = (
    <div className="pile-stack">
      {isMyHand ? (
        <>
          {/* Bottom player: Trash on top, Deck on bottom */}
          <div
            ref={trashRef}
            className="info-compact hoverable"
            style={{
              backgroundImage: trashTopCardId
                ? `url(/images/cards/${trashTopCardId}.png)`
                : 'none'
            }}
            onMouseEnter={handleTrashMouseEnter}
            onMouseLeave={handleTrashMouseLeave}
          >
            <div className="info-label">Trash</div>
            <div className="info-value">{trashCount}</div>
          </div>
          <div
            className="info-compact"
            style={{
              backgroundImage: deckCount > 0
                ? 'url(/images/cards/back.png)'
                : 'none'
            }}
          >
            <div className="info-label">Deck</div>
            <div className="info-value">{deckCount}</div>
          </div>
        </>
      ) : (
        <>
          {/* Top player: Deck on top, Trash on bottom */}
          <div
            className="info-compact"
            style={{
              backgroundImage: deckCount > 0
                ? 'url(/images/cards/back.png)'
                : 'none'
            }}
          >
            <div className="info-label">Deck</div>
            <div className="info-value">{deckCount}</div>
          </div>
          <div
            ref={trashRef}
            className="info-compact hoverable"
            style={{
              backgroundImage: trashTopCardId
                ? `url(/images/cards/${trashTopCardId}.png)`
                : 'none'
            }}
            onMouseEnter={handleTrashMouseEnter}
            onMouseLeave={handleTrashMouseLeave}
          >
            <div className="info-label">Trash</div>
            <div className="info-value">{trashCount}</div>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className={`hand-area-compact ${isMyHand ? "my-hand" : "opponent-hand"}`}>
      {/* Bottom player: Pile stack on left */}
      {isMyHand && pileStack}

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
              showPopover={!isHidden && !!card}
            />
          );
        })}
      </div>

      {/* Win Lamps */}
      <div className="win-indicator-compact">
        {[1, 2, 3].map((i) => (
          <div key={i} className={`win-lamp ${i <= winCount ? "active" : ""}`} />
        ))}
      </div>

      {/* Top player: Pile stack on right */}
      {!isMyHand && pileStack}

      {/* Trash Popover */}
      {hoveringTrash && trashTopCardId && (
        <CardPopover
          card={{
            id: trashTopCardId,
            type: "unknown",
            name: "Trash Card",
          }}
          imageOnly={true}
          position={popoverPosition}
        />
      )}
    </div>
  );
};
