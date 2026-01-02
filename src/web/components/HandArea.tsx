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
  prompt?: any; // Current pick prompt
  onPromptResponse?: (response: string) => void; // Handle prompt response
  activeDigimonName?: string; // Name of active digimon (empty if no active)
  // Animation zone refs
  zoneRefs?: [
    React.RefObject<HTMLDivElement | null>,
    React.RefObject<HTMLDivElement | null>,
    React.RefObject<HTMLDivElement | null>,
    React.RefObject<HTMLDivElement | null>
  ];
  deckRef?: React.RefObject<HTMLDivElement | null>;
  trashRef?: React.RefObject<HTMLDivElement | null>;
  hidingZones?: Set<string>; // Zones currently animating FROM (should be hidden)
  playerKey?: string; // "p1" or "p2" to identify which player's zones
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
  prompt,
  onPromptResponse,
  activeDigimonName,
  zoneRefs,
  deckRef,
  trashRef: trashRefProp,
  hidingZones,
  playerKey,
}) => {
  const [hoveringTrash, setHoveringTrash] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const trashRefLocal = useRef<HTMLDivElement>(null);

  // Use provided ref or fallback to local ref
  const trashRef = trashRefProp || trashRefLocal;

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

  // Check if we have a pick prompt
  const hasPickPrompt = prompt && prompt.type === "pick" && prompt.options;

  // Check if this is active digimon selection with empty slot
  const isActiveDigimonSelection =
    hasPickPrompt &&
    prompt.question?.toLowerCase().includes("active") &&
    (!activeDigimonName || activeDigimonName === "");

  // Parse options to determine which cards/deck should show OK badge or penalty badge
  const getCardSelectionBadge = (slot: number): string | null => {
    if (!hasPickPrompt) return null;

    const option = `hand-${slot}`;
    if (!prompt.options.includes(option)) return null;

    // If selecting active digimon and slot is empty, show penalty badges based on card level
    if (isActiveDigimonSelection) {
      const card = cards[slot];
      if (!card || !card.level) return "/images/badges/badge-select-ok.svg";

      const levelUpper = card.level.toUpperCase();
      switch (levelUpper) {
        case "C": // Champion - half penalty
          return "/images/badges/badge-select-half.svg";
        case "U": // Ultimate - quarter penalty
          return "/images/badges/badge-select-quarter.svg";
        case "R": // Rookie - no penalty
        default:
          return "/images/badges/badge-select-ok.svg";
      }
    }

    // Default: show OK badge
    return "/images/badges/badge-select-ok.svg";
  };

  const isDeckSelectable = hasPickPrompt && prompt.options.includes("deck");

  const handleDeckClick = () => {
    if (isDeckSelectable && onPromptResponse) {
      onPromptResponse("deck");
    }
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
            ref={deckRef}
            className={`info-compact ${isDeckSelectable ? 'hoverable selectable' : ''}`}
            style={{
              backgroundImage: deckCount > 0
                ? 'url(/images/cards/back.png)'
                : 'none',
              cursor: isDeckSelectable ? 'pointer' : 'default',
            }}
            onClick={isDeckSelectable ? handleDeckClick : undefined}
          >
            <div className="info-label">Deck</div>
            <div className="info-value">{deckCount}</div>
            {isDeckSelectable && (
              <img
                src="/images/badges/badge-select-ok.svg"
                alt="Select"
                className="selection-badge"
              />
            )}
          </div>
        </>
      ) : (
        <>
          {/* Top player: Deck on top, Trash on bottom */}
          <div
            ref={deckRef}
            className={`info-compact ${isDeckSelectable ? 'hoverable selectable' : ''}`}
            style={{
              backgroundImage: deckCount > 0
                ? 'url(/images/cards/back.png)'
                : 'none',
              cursor: isDeckSelectable ? 'pointer' : 'default',
            }}
            onClick={isDeckSelectable ? handleDeckClick : undefined}
          >
            <div className="info-label">Deck</div>
            <div className="info-value">{deckCount}</div>
            {isDeckSelectable && (
              <img
                src="/images/badges/badge-select-ok.svg"
                alt="Select"
                className="selection-badge"
              />
            )}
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
        {[1, 2, 3, 4].map((slot, index) => {
          const card = cards[slot];
          const selectionBadge = isMyHand ? getCardSelectionBadge(slot) : null;
          const zoneRef = zoneRefs?.[index];

          // Check if this card slot is currently animating away (should be hidden)
          const isAnimating = hidingZones && playerKey && hidingZones.has(`${playerKey}-hand-${slot}`);

          return (
            <div
              key={slot}
              ref={zoneRef}
              style={{
                display: "inline-block",
                opacity: isAnimating ? 0 : 1,
                transition: "opacity 0.1s ease"
              }}
            >
              <Card
                card={card}
                slot={slot}
                isHidden={isHidden}
                isClickable={isMyHand && !!card}
                isSelected={selectedSlot === slot}
                onClick={() => handleCardClick(slot)}
                size="medium"
                showPopover={!isHidden && !!card}
                selectionBadge={selectionBadge}
              />
            </div>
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
