/**
 * PromptDialog - Interactive dialog for player actions
 */
import React from "react";
import "./PromptDialog.css";
import type { CardData } from "./Card";

interface PromptDialogProps {
  prompt: {
    commandId: string;
    question?: string;
    buttons?: string[];
    options?: string[];
    skipable?: boolean;
    type: "prompt" | "pick" | "attack";
  };
  handCards?: Record<number, CardData>;
  attackInfo?: {
    cAttack: string | null;
    cPower: number;
    tAttack: string | null;
    tPower: number;
    xAttack: string | null;
    xPower: number;
  };
  onResponse: (response: string) => void;
}

export const PromptDialog: React.FC<PromptDialogProps> = ({
  prompt,
  handCards,
  attackInfo,
  onResponse,
}) => {
  // Format option text with card details
  const formatOption = (
    option: string,
    index: number
  ): { number: string; text: string; card?: CardData } => {
    // Check if option is in format "hand-X"
    const handMatch = option.match(/^hand-(\d+)$/);
    if (handMatch && handMatch[1] && handCards) {
      const slot = parseInt(handMatch[1]);
      const card = handCards[slot];
      if (card) {
        const levelAbbrev = card.level ? card.level.charAt(0).toUpperCase() : "?";
        return {
          number: `${index + 1}`,
          text: `[${levelAbbrev}] ${card.name}`,
          card,
        };
      }
    }
    // Fallback: use original option text
    return {
      number: `${index + 1}`,
      text: option,
    };
  };

  const handleButtonClick = (value: string) => {
    onResponse(value);
  };

  return (
    <div className="prompt-dialog-overlay">
      <div className="prompt-dialog">
        <div className="prompt-header">
          {prompt.question ||
            (prompt.type === "attack" ? "SELECT YOUR ATTACK" : "Choose Option")}
        </div>

        <div className="prompt-content">
          {prompt.type === "attack" && attackInfo ? (
            /* Attack Selection */
            <div className="attack-options">
              <button
                className="attack-button circle"
                onClick={() => handleButtonClick("c")}
              >
                <span className="attack-icon">○</span>
                <div className="attack-info">
                  <div className="attack-name">
                    {attackInfo.cAttack || "Circle"}
                  </div>
                  <div className="attack-power">{attackInfo.cPower}</div>
                </div>
              </button>

              <button
                className="attack-button triangle"
                onClick={() => handleButtonClick("t")}
              >
                <span className="attack-icon">△</span>
                <div className="attack-info">
                  <div className="attack-name">
                    {attackInfo.tAttack || "Triangle"}
                  </div>
                  <div className="attack-power">{attackInfo.tPower}</div>
                </div>
              </button>

              <button
                className="attack-button cross"
                onClick={() => handleButtonClick("x")}
              >
                <span className="attack-icon">✕</span>
                <div className="attack-info">
                  <div className="attack-name">
                    {attackInfo.xAttack || "Cross"}
                  </div>
                  <div className="attack-power">{attackInfo.xPower}</div>
                </div>
              </button>
            </div>
          ) : prompt.type === "pick" && prompt.options ? (
            /* Pick Options (Cards or Choices) */
            <div className="pick-options">
              {prompt.options.map((option, i) => {
                const formatted = formatOption(option, i);
                return (
                  <button
                    key={i}
                    className="pick-button"
                    onClick={() => handleButtonClick(option)}
                  >
                    <span className="option-number">{formatted.number}</span>
                    <span className="option-text">{formatted.text}</span>
                    {formatted.card && (
                      <div className="option-card-preview">
                        {formatted.card.type === "option" ? (
                          <span className="card-type">Option</span>
                        ) : (
                          <div className="card-stats-mini">
                            <span>HP: {formatted.card.hp || 0}</span>
                            <span>○: {formatted.card.cPow || 0}</span>
                            <span>△: {formatted.card.tPow || 0}</span>
                            <span>✕: {formatted.card.xPow || 0}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
              {prompt.skipable && (
                <button
                  className="pick-button skip-button"
                  onClick={() => handleButtonClick("")}
                >
                  <span className="option-number">0</span>
                  <span className="option-text">Skip</span>
                </button>
              )}
            </div>
          ) : prompt.buttons ? (
            /* Regular Buttons */
            <div className="button-options">
              {prompt.buttons.map((button, i) => (
                <button
                  key={i}
                  className="dialog-button"
                  onClick={() => handleButtonClick(`${i + 1}`)}
                >
                  <span className="button-number">{i + 1}</span>
                  <span className="button-text">{button}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
