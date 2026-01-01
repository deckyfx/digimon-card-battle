/**
 * ActiveArea - Shows active Digimon, DP, and Support (compact layout)
 */
import React from "react";
import { Card } from "./Card";
import type { CardData } from "./Card";
import "./ActiveArea.css";

interface ActiveAreaProps {
  player: "p1" | "p2";
  name: string;
  level: string;
  specialty: string | null;
  cardId: string | null; // Card no (string)
  dpTotal: number;
  dpCount: number;
  supportCardId: string | null; // Card no (string)
  supportCardName: string | null;
  supportEffect: string | null;
}

export const ActiveArea: React.FC<ActiveAreaProps> = ({
  player,
  name,
  level,
  specialty,
  cardId,
  dpTotal,
  dpCount,
  supportCardId,
  supportCardName,
  supportEffect,
}) => {
  const hasActiveDigimon = name && name !== "" && cardId;
  const hasSupport = supportCardId && supportCardName;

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

  // Create card data for support
  const supportCard: CardData | undefined = hasSupport
    ? {
        id: supportCardId!,
        name: supportCardName!,
        type: "option",
      }
    : undefined;

  return (
    <div className={`active-area-compact ${player}`}>
      {player === "p1" ? (
        <>
          {/* DP */}
          <div className="dp-compact">
            <div className="dp-label">DP</div>
            <div className="dp-value">{dpTotal}</div>
            <div className="dp-dots">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className={`dp-dot ${i < dpCount ? "active" : ""}`}>
                  {i < dpCount ? "●" : "○"}
                </span>
              ))}
            </div>
          </div>

          {/* Active Digimon */}
          <div className="digimon-slot">
            <Card card={activeCard} size="large" />
          </div>

          {/* Support */}
          <div className="support-slot">
            <Card card={supportCard} size="medium" />
          </div>
        </>
      ) : (
        <>
          {/* Support */}
          <div className="support-slot">
            <Card card={supportCard} size="medium" />
          </div>

          {/* Active Digimon */}
          <div className="digimon-slot">
            <Card card={activeCard} size="large" />
          </div>

          {/* DP */}
          <div className="dp-compact">
            <div className="dp-label">DP</div>
            <div className="dp-value">{dpTotal}</div>
            <div className="dp-dots">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className={`dp-dot ${i < dpCount ? "active" : ""}`}>
                  {i < dpCount ? "●" : "○"}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
