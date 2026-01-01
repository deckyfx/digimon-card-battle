/**
 * ActiveArea - Shows active Digimon with stats, DP, and Support
 */
import React from "react";
import "./ActiveArea.css";

interface ActiveAreaProps {
  player: "p1" | "p2";
  name: string;
  level: string;
  hp: number;
  cPower: number;
  tPower: number;
  xPower: number;
  xEffect: string | null;
  specialty: string | null;
  dpTotal: number;
  dpCount: number;
  supportEffect: string | null;
  supportCardName: string | null;
}

const getSpecialtyColor = (specialty: string | null): string => {
  if (!specialty || specialty === "") return "#6b7280";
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

export const ActiveArea: React.FC<ActiveAreaProps> = ({
  player,
  name,
  level,
  hp,
  cPower,
  tPower,
  xPower,
  xEffect,
  specialty,
  dpTotal,
  dpCount,
  supportEffect,
  supportCardName,
}) => {
  const hasActiveDigimon = name && name !== "";
  const borderColor = getSpecialtyColor(specialty);

  // DP Box Component
  const DPBox = () => (
    <div className="battle-box dp-box">
      <div className="box-header">DP</div>
      <div className="box-content">
        <div className="dp-total">
          Total: <span className="dp-total-value">{dpTotal}</span>
        </div>
        <div className="dp-dots">
          {/* First row - 4 dots */}
          <div className="dp-row">
            {Array.from({ length: 4 }).map((_, i) => (
              <span key={i} className={`dp-dot ${i < dpCount ? "active" : ""}`}>
                {i < dpCount ? "●" : "○"}
              </span>
            ))}
          </div>
          {/* Second row - 4 dots */}
          <div className="dp-row">
            {Array.from({ length: 4 }).map((_, i) => {
              const dotIndex = i + 4;
              return (
                <span
                  key={dotIndex}
                  className={`dp-dot ${dotIndex < dpCount ? "active" : ""}`}
                >
                  {dotIndex < dpCount ? "●" : "○"}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  // Digimon Box Component
  const DigimonBox = () => (
    <div
      className={`battle-box digimon-box ${hasActiveDigimon ? "has-digimon" : ""}`}
      style={{ borderColor }}
    >
      <div className="box-header" style={{ backgroundColor: borderColor }}>
        {hasActiveDigimon ? `[${level}] ${name}` : player === "p1" ? "My Digimon" : "Opponent Digimon"}
      </div>
      <div className="box-content">
        {hasActiveDigimon ? (
          <>
            <div className="digimon-stat">
              <span className="stat-label">HP:</span>
              <span className="stat-value">{hp || 0}</span>
            </div>
            <div className="digimon-stat">
              <span className="attack-icon circle">○</span>
              <span className="stat-value">{cPower || 0}</span>
            </div>
            <div className="digimon-stat">
              <span className="attack-icon triangle">△</span>
              <span className="stat-value">{tPower || 0}</span>
            </div>
            <div className="digimon-stat">
              <span className="attack-icon cross">✕</span>
              <span className="stat-value">{xPower || 0}</span>
            </div>
            {xEffect && xEffect !== "None" && (
              <div className="x-effect-section">
                <div className="effect-label">Effect:</div>
                <div className="effect-text">{xEffect.substring(0, 30)}</div>
              </div>
            )}
          </>
        ) : (
          <div className="empty-digimon">No Active Digimon</div>
        )}
      </div>
    </div>
  );

  // Support Box Component
  const SupportBox = () => (
    <div className="battle-box support-box">
      <div className="box-header">Support</div>
      <div className="box-content">
        {supportEffect ? (
          <>
            <div className="support-card-name">{supportCardName}</div>
            <div className="support-effect-text">{supportEffect}</div>
          </>
        ) : (
          <div className="empty-support">No Support</div>
        )}
      </div>
    </div>
  );

  return (
    <div className={`active-area ${player}`}>
      {player === "p1" ? (
        <>
          <DPBox />
          <DigimonBox />
          <SupportBox />
        </>
      ) : (
        <>
          <SupportBox />
          <DigimonBox />
          <DPBox />
        </>
      )}
    </div>
  );
};
