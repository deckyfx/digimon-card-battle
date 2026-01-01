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
    xEffect: string | null;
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
      <div className="prompt-dialog" key={prompt.commandId}>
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
                <div className="attack-top-row">
                  <span className="attack-icon">○</span>
                  <div className="attack-info">
                    <div className="attack-name">
                      {attackInfo.cAttack || "Circle"}
                    </div>
                    <div className="attack-power">{attackInfo.cPower}</div>
                  </div>
                </div>
              </button>

              <button
                className="attack-button triangle"
                onClick={() => handleButtonClick("t")}
              >
                <div className="attack-top-row">
                  <span className="attack-icon">△</span>
                  <div className="attack-info">
                    <div className="attack-name">
                      {attackInfo.tAttack || "Triangle"}
                    </div>
                    <div className="attack-power">{attackInfo.tPower}</div>
                  </div>
                </div>
              </button>

              <button
                className="attack-button cross"
                onClick={() => handleButtonClick("x")}
              >
                <div className="attack-top-row">
                  <span className="attack-icon">✕</span>
                  <div className="attack-info">
                    <div className="attack-name">
                      {attackInfo.xAttack || "Cross"}
                    </div>
                    <div className="attack-power">{attackInfo.xPower}</div>
                  </div>
                </div>
                {attackInfo.xEffect && attackInfo.xEffect !== "None" && (
                  <div className="attack-effect">{attackInfo.xEffect}</div>
                )}
              </button>
            </div>
          ) : prompt.type === "pick" && prompt.options ? (
            /* Pick Type - Show instruction only, cards/deck are clickable in the game area */
            <div className="pick-instruction">
              <p className="instruction-text">
                Click on the highlighted cards or deck to make your selection.
              </p>
              {prompt.skipable && (
                <button
                  className="skip-button-alt"
                  onClick={() => handleButtonClick("")}
                >
                  Skip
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
