/**
 * HandArea - Displays 4 hand card slots with card details
 */
import React from "react";
import { Box, Text } from "ink";
import { TitledBox } from "@mishieck/ink-titled-box";
import { log } from "./logger";

interface CardData {
  number?: string;
  type: string;
  name: string;
  level?: string;
  specialty?: string;
  hp?: number;
  dpr?: number;
  dpb?: number;
  cAttack?: string;
  cPow?: number;
  tAttack?: string;
  tPow?: number;
  xAttack?: string;
  xPow?: number;
  xEffect?: string;
  support?: string;
}

interface HandAreaProps {
  cards: Map<number, CardData>;
}

export const HandArea: React.FC<HandAreaProps> = ({ cards }) => {
  // Log current hand state
  const cardSummary = Array.from(cards.entries()).map(([slot, card]) => ({
    slot,
    name: card?.name,
    isValid: !!(card && (card.name || card.number))
  }));

  const getSpecialtyColor = (specialty?: string): string => {
    if (!specialty) return "gray";
    switch (specialty) {
      case "Fire":
        return "red";
      case "Ice":
        return "cyan";
      case "Nature":
        return "green";
      case "Darkness":
        return "magenta";
      case "Rare":
        return "yellow";
      default:
        return "white";
    }
  };

  return (
    <Box>
      {[1, 2, 3, 4].map((slot) => {
        const card = cards.get(slot);
        const isPlaceholder = card && "placeholder" in card;
        // Check if card is valid (has required fields)
        const isValidCard = card && (card.name || card.number);
        const isOption = card?.type === "option";
        const borderColor = isValidCard
          ? isPlaceholder
            ? "white"
            : isOption
            ? "gray"
            : getSpecialtyColor(card.specialty)
          : "gray";

        const card_level = card?.level && !isOption ? `[${card.level}] ` : "";
        const titleText = isValidCard && !isPlaceholder
          ? `${card_level}${card.name.substring(0, 20)}`
          : `Slot ${slot}`;

        return (
          <TitledBox
            key={`${slot}-${titleText}`}
            titles={[titleText]}
            borderColor={borderColor}
            borderStyle="single"
            flexDirection="column"
            width={25}
            height={9}
            marginRight={1}
            paddingX={1}
          >
            {isValidCard ? (
              isPlaceholder ? (
                // Placeholder for opponent's hidden card
                <Box justifyContent="center" alignItems="center" height="100%">
                  <Text bold color="yellow">
                    🂠
                  </Text>
                  <Text dimColor>Card Back</Text>
                </Box>
              ) : (
                <>
                  {isOption ? (
                    <>
                      <Text dimColor>Option</Text>
                      {/* Option Card - Show Support Effect */}
                      <Box flexDirection="column">
                        <Text dimColor>Support:</Text>
                        <Text color="green">
                          {card.support?.substring(0, 35) || "None"}
                        </Text>
                      </Box>
                    </>
                  ) : (
                    <>
                      {/* Digimon Card - Show Stats */}
                      <Box flexDirection="column">
                        {/* Row 1: HP and Circle */}
                        <Box flexDirection="row" justifyContent="space-between">
                          <Text>HP: {String(card.hp || 0).padStart(5, ' ')}</Text>
                          <Text><Text color="red">○</Text>: {String(card.cPow || 0).padStart(5, ' ')}</Text>
                        </Box>
                        {/* Row 2: Triangle and Cross */}
                        <Box flexDirection="row" justifyContent="space-between">
                          <Text><Text color="green">△</Text> : {String(card.tPow || 0).padStart(5, ' ')}</Text>
                          <Text><Text color="blue">✕</Text>: {String(card.xPow || 0).padStart(5, ' ')}</Text>
                        </Box>
                      </Box>

                      {/* X Effect */}
                      {card.xEffect && card.xEffect !== "None" && (
                        <Text color="yellow"><Text color="blue">✕</Text> Eff: {card.xEffect.substring(0, 14)}</Text>
                      )}

                      {/* DP Info */}
                      <Text>
                        DP: {card.dpr || 0} (+{card.dpb || 0})
                      </Text>

                      {/* Show Support Effect */}
                      <Box flexDirection="column">
                        <Text dimColor>Support:</Text>
                        <Text color="green">
                          {card.support?.substring(0, 35) || "None"}
                        </Text>
                      </Box>
                    </>
                  )}
                </>
              )
            ) : (
              <Box justifyContent="center" alignItems="center" height="100%">
                <Text dimColor>Empty</Text>
              </Box>
            )}
          </TitledBox>
        );
      })}
    </Box>
  );
};
