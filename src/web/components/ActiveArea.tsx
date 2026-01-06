/**
 * ActiveArea - Shows active Digimon, DP, and Support (compact layout)
 */
import React, { useState, useEffect, useRef } from "react";
import { Card } from "./Card";
import type { CardData } from "./Card";
import { CardPopover } from "./CardPopover";
import { AnimatedNumber } from "./AnimatedNumber";
import "./ActiveArea.css";

interface ActiveAreaProps {
  player: "p1" | "p2";
  name: string;
  level: string;
  specialty: string | null;
  cardId: string | null; // Card no (string)
  hp: number;
  cPower: number;
  tPower: number;
  xPower: number;
  cAttack: string | null;
  tAttack: string | null;
  xAttack: string | null;
  xEffect: string | null;
  dpTotal: number;
  dpCount: number;
  dpTopCardId: string | null; // Card no (string)
  supportCardId: string | null; // Card no (string)
  supportCardName: string | null;
  supportEffect: string | null;
  supportFaceDown: boolean; // Server-controlled: true = show as face-down card back
  stateVersion?: number; // Increment when new state arrives to hide popovers
  // Animation zone refs
  activeRef?: React.RefObject<HTMLDivElement | null>;
  supportRef?: React.RefObject<HTMLDivElement | null>;
  dpRef?: React.RefObject<HTMLDivElement | null>;
  // Animation hiding
  hidingZones?: Set<string>;
  playerKey?: string;
}

export const ActiveArea: React.FC<ActiveAreaProps> = ({
  player,
  name,
  level,
  specialty,
  cardId,
  hp,
  cPower,
  tPower,
  xPower,
  cAttack,
  tAttack,
  xAttack,
  xEffect,
  dpTotal,
  dpCount,
  dpTopCardId,
  supportCardId,
  supportCardName,
  supportEffect,
  supportFaceDown,
  stateVersion = 0,
  activeRef,
  supportRef,
  dpRef: dpRefProp,
  hidingZones,
  playerKey,
}) => {
  const [hoveringDP, setHoveringDP] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const dpRefLocal = useRef<HTMLDivElement>(null);

  // Use provided ref or fallback to local ref
  const dpRef = dpRefProp || dpRefLocal;

  const hasActiveDigimon = name && name !== "" && cardId;
  const hasSupport = supportCardId && supportCardName;
  const hasSupportHidden = supportFaceDown && !supportCardId; // Support exists but hidden (cardId: null)

  // Hide popover when new state arrives
  useEffect(() => {
    setHoveringDP(false);
  }, [stateVersion]);

  const handleDPMouseEnter = () => {
    if (!dpTopCardId) return;

    const rect = dpRef.current?.getBoundingClientRect();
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
      setHoveringDP(true);
    }
  };

  const handleDPMouseLeave = () => {
    setHoveringDP(false);
  };

  // Create card data for active digimon
  const activeCard: CardData | undefined = hasActiveDigimon
    ? {
        id: cardId!,
        name,
        type: "digimon",
        level,
        specialty: specialty || undefined,
      }
    : undefined;

  // Check if support zone is animating (should be hidden)
  const isSupportAnimating = hidingZones && playerKey && hidingZones.has(`${playerKey}-support`);

  // Create card data for support
  const supportCard: CardData | undefined = isSupportAnimating
    ? undefined // Show empty during animation
    : hasSupport
    ? {
        id: supportCardId!,
        name: supportCardName!,
        type: "option",
        faceDown: supportFaceDown,
      }
    : hasSupportHidden
    ? {
        id: "hidden",
        name: "Hidden Support",
        type: "option",
        faceDown: true, // Show card back
      }
    : undefined;

  return (
    <div className={`active-area-compact ${player}`}>
      {player === "p1" ? (
        <>
          {/* DP */}
          <div className="dp-stack">
            {/* DP Total Block - Card-like */}
            <div
              ref={dpRef}
              className="dp-total-block hoverable"
              style={{
                backgroundImage: dpTopCardId
                  ? `url(/images/cards/${dpTopCardId}.png)`
                  : 'none'
              }}
              onMouseEnter={handleDPMouseEnter}
              onMouseLeave={handleDPMouseLeave}
            >
              <div className="dp-label">DP</div>
              <div className="dp-value">
                <AnimatedNumber value={dpTotal} />
              </div>
            </div>

            {/* DP Dots - Stacked 4x2 */}
            <div className="dp-dots-container">
              {/* Row 1: dots 0-3 */}
              <div className="dp-dots-row">
                {Array.from({ length: 4 }).map((_, i) => (
                  <span key={i} className={`dp-dot ${i < dpCount ? "active" : ""}`}>
                    {i < dpCount ? "●" : "○"}
                  </span>
                ))}
              </div>
              {/* Row 2: dots 4-7 */}
              <div className="dp-dots-row">
                {Array.from({ length: 4 }).map((_, i) => {
                  const dotIndex = i + 4;
                  return (
                    <span key={dotIndex} className={`dp-dot ${dotIndex < dpCount ? "active" : ""}`}>
                      {dotIndex < dpCount ? "●" : "○"}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Digimon */}
          <div ref={activeRef} className="digimon-slot">
            <Card card={activeCard} size="large" showPopover={!!activeCard} />
            {/* HP Bar - Always rendered to preserve animation state */}
            <div className="hp-bar" style={{ visibility: hasActiveDigimon ? 'visible' : 'hidden' }}>
              <AnimatedNumber value={hp} className="hp-text" />
            </div>
          </div>

          {/* Attack Stats Zone - Always visible */}
          <div className="attack-stats-zone">
            <div className="attack-stat">
              <img src="/images/icons/attack-circle.svg" alt="Circle" className="attack-stat-icon" />
              <AnimatedNumber value={hasActiveDigimon ? cPower : 0} className="attack-stat-value" />
            </div>
            <div className="attack-stat">
              <img src="/images/icons/attack-triangle.svg" alt="Triangle" className="attack-stat-icon" />
              <AnimatedNumber value={hasActiveDigimon ? tPower : 0} className="attack-stat-value" />
            </div>
            <div className="attack-stat">
              <img src="/images/icons/attack-cross.svg" alt="Cross" className="attack-stat-icon" />
              <AnimatedNumber value={hasActiveDigimon ? xPower : 0} className="attack-stat-value" />
            </div>
            <div className="x-effect-text">
              <span className="x-effect-label">X:</span>
              <span className="x-effect-value">
                {hasActiveDigimon && xEffect && xEffect !== "None" ? xEffect : "-"}
              </span>
            </div>
          </div>

          {/* Support */}
          <div ref={supportRef} className="support-slot">
            <Card card={supportCard} size="medium" showPopover={!!supportCard} />
          </div>
        </>
      ) : (
        <>
          {/* Support */}
          <div ref={supportRef} className="support-slot">
            <Card card={supportCard} size="medium" showPopover={!!supportCard} />
          </div>

          {/* Attack Stats Zone - Left side for opponent, always visible */}
          <div className="attack-stats-zone">
            <div className="attack-stat">
              <img src="/images/icons/attack-circle.svg" alt="Circle" className="attack-stat-icon" />
              <AnimatedNumber value={hasActiveDigimon ? cPower : 0} className="attack-stat-value" />
            </div>
            <div className="attack-stat">
              <img src="/images/icons/attack-triangle.svg" alt="Triangle" className="attack-stat-icon" />
              <AnimatedNumber value={hasActiveDigimon ? tPower : 0} className="attack-stat-value" />
            </div>
            <div className="attack-stat">
              <img src="/images/icons/attack-cross.svg" alt="Cross" className="attack-stat-icon" />
              <AnimatedNumber value={hasActiveDigimon ? xPower : 0} className="attack-stat-value" />
            </div>
            <div className="x-effect-text">
              <span className="x-effect-label">X:</span>
              <span className="x-effect-value">
                {hasActiveDigimon && xEffect && xEffect !== "None" ? xEffect : "-"}
              </span>
            </div>
          </div>

          {/* Active Digimon */}
          <div ref={activeRef} className="digimon-slot">
            <Card card={activeCard} size="large" showPopover={!!activeCard} />
            {/* HP Bar - Always rendered to preserve animation state */}
            <div className="hp-bar" style={{ visibility: hasActiveDigimon ? 'visible' : 'hidden' }}>
              <AnimatedNumber value={hp} className="hp-text" />
            </div>
          </div>

          {/* DP */}
          <div className="dp-stack">
            {/* DP Total Block - Card-like */}
            <div
              ref={dpRef}
              className="dp-total-block hoverable"
              style={{
                backgroundImage: dpTopCardId
                  ? `url(/images/cards/${dpTopCardId}.png)`
                  : 'none'
              }}
              onMouseEnter={handleDPMouseEnter}
              onMouseLeave={handleDPMouseLeave}
            >
              <div className="dp-label">DP</div>
              <div className="dp-value">
                <AnimatedNumber value={dpTotal} />
              </div>
            </div>

            {/* DP Dots - Stacked 4x2 */}
            <div className="dp-dots-container">
              {/* Row 1: dots 0-3 */}
              <div className="dp-dots-row">
                {Array.from({ length: 4 }).map((_, i) => (
                  <span key={i} className={`dp-dot ${i < dpCount ? "active" : ""}`}>
                    {i < dpCount ? "●" : "○"}
                  </span>
                ))}
              </div>
              {/* Row 2: dots 4-7 */}
              <div className="dp-dots-row">
                {Array.from({ length: 4 }).map((_, i) => {
                  const dotIndex = i + 4;
                  return (
                    <span key={dotIndex} className={`dp-dot ${dotIndex < dpCount ? "active" : ""}`}>
                      {dotIndex < dpCount ? "●" : "○"}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* DP Popover */}
      {hoveringDP && dpTopCardId && (
        <CardPopover
          card={{
            id: dpTopCardId,
            type: "unknown",
            name: "DP Card",
          }}
          imageOnly={true}
          position={popoverPosition}
        />
      )}
    </div>
  );
};
