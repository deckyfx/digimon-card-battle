/**
 * BattleArena - Main battle UI layout for terminal
 */
import React from "react";
import { Box, Text } from "ink";
import { TitledBox } from "@mishieck/ink-titled-box";
import { PlayerInfo } from "./PlayerInfo";
import { HandArea } from "./HandArea";
import { ActiveArea } from "./ActiveArea";
import { WinIndicator } from "./WinIndicator";
import { log } from "./logger";

interface BattleState {
  p1: PlayerState;
  p2: PlayerState;
}

interface HandCardData {
  number?: string;
  name: string;
  level: string;
  type: string;
  specialty?: string;
  hp?: number;
  cPow?: number;
  tPow?: number;
  xPow?: number;
  xEffect?: string;
  support?: string;
  dpb?: number;
  dpr?: number;
}

interface PlayerState {
  phase: string | null;
  win_count: number;
  a_name: string;
  a_level: string;
  a_hp: number;
  a_c_power: number;
  a_c_attack: string | null;
  a_t_power: number;
  a_t_attack: string | null;
  a_x_power: number;
  a_x_attack: string | null;
  a_x_effect: string | null;
  a_attack: string | null;
  a_speciality: string | null;
  a_penalty: string | null;
  support_effect: string | null;
  support_card_name: string | null;
  dp_total: number;
  dp_count: number;
  deck_count: number;
  trash_count: number;
  is_turn: boolean;
  hand_cards: Record<number, HandCardData>;
}

interface BattleArenaProps {
  p1Name: string;
  p2Name: string;
  p1DeckName: string;
  p2DeckName: string;
  battleState: BattleState;
  phase: string;
  playerKey: "p1" | "p2";
  pendingPrompt?: any;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  p1Name,
  p2Name,
  p1DeckName,
  p2DeckName,
  battleState,
  phase,
  playerKey,
  pendingPrompt,
}) => {
  // Perspective-based: always show "me" at bottom and "opponent" at top
  const myPlayer = playerKey === "p1" ? battleState.p1 : battleState.p2;
  const opponentPlayer = playerKey === "p1" ? battleState.p2 : battleState.p1;
  const myName = playerKey === "p1" ? p1Name : p2Name;
  const opponentName = playerKey === "p1" ? p2Name : p1Name;
  const myDeckName = playerKey === "p1" ? p1DeckName : p2DeckName;
  const opponentDeckName = playerKey === "p1" ? p2DeckName : p1DeckName;

  // Convert Record to Map for HandArea component
  const myHandCards = new Map<number, HandCardData>();
  Object.entries(myPlayer.hand_cards).forEach(([slot, card]) => {
    myHandCards.set(parseInt(slot), card);
  });

  const opponentHandCards = new Map<number, HandCardData>();
  Object.entries(opponentPlayer.hand_cards).forEach(([slot, card]) => {
    opponentHandCards.set(parseInt(slot), card);
  });

  // Helper function to format option text with card details
  const formatOption = (option: string | undefined, index: number): { number: string; text: string } => {
    if (!option) {
      return {
        number: `[${index + 1}]`,
        text: "Unknown"
      };
    }
    // Check if option is in format "hand-X"
    const handMatch = option.match(/^hand-(\d+)$/);
    if (handMatch && handMatch[1]) {
      const slot = parseInt(handMatch[1]);
      const card = myPlayer.hand_cards[slot];
      if (card) {
        // Get level abbreviation
        const levelAbbrev = card.level ? card.level.charAt(0).toUpperCase() : "?";
        return {
          number: `[${index + 1}]`,
          text: `[${levelAbbrev}] ${card.name}`
        };
      }
    }
    // Fallback: use original option text
    return {
      number: `[${index + 1}]`,
      text: option
    };
  };

  return (
    <Box flexDirection="column" padding={1}>
      {/* Opponent Area (Top) */}
      <TitledBox
        titles={["Opponent Hand"]}
        flexDirection="column"
        borderStyle="round"
        borderColor="white"
      >
        <PlayerInfo
          name={opponentName}
          deckName={opponentDeckName}
          turnInfo={opponentPlayer.is_turn ? "THEIR TURN" : "WAITING"}
          phase={opponentPlayer.phase}
        />

        <Box marginTop={1} justifyContent="flex-end">
          <WinIndicator count={opponentPlayer.win_count} />
          <HandArea cards={opponentHandCards} />
          <Box marginLeft={2} flexDirection="column">
            <Text>Deck: {opponentPlayer.deck_count}</Text>
            <Text>Trash: {opponentPlayer.trash_count}</Text>
          </Box>
        </Box>
      </TitledBox>

      {/* Prompt Area - Below Opponent Hand - Always Reserved */}
      <Box height={3}>
        {pendingPrompt ? (
          <TitledBox
            titles={[pendingPrompt.question || (pendingPrompt.type === "attack" ? "SELECT YOUR ATTACK" : "Choose Option")]}
            titleJustify="center"
            borderStyle="double"
            borderColor="yellow"
            flexDirection="column"
            width="100%"
          >
            {pendingPrompt.type === "attack" ? (
              <Box justifyContent="center">
                <Text>
                  <Text color="red">[C]</Text> {myPlayer.a_c_attack || "Circle"}: {myPlayer.a_c_power} |{" "}
                  <Text color="green">[T]</Text> {myPlayer.a_t_attack || "Triangle"}: {myPlayer.a_t_power} |{" "}
                  <Text color="blue">[X]</Text> {myPlayer.a_x_attack || "Cross"}: {myPlayer.a_x_power}
                </Text>
              </Box>
            ) : pendingPrompt.type === "pick" ? (
              <Box justifyContent="center">
                <Text>
                  {pendingPrompt.options.map((option: string, i: number) => {
                    const formatted = formatOption(option, i);
                    return (
                      <Text key={i}>
                        <Text color="cyan">{formatted.number}</Text> {formatted.text}
                        {i < pendingPrompt.options.length - 1 && " | "}
                      </Text>
                    );
                  })}
                  {pendingPrompt.skipable && (
                    <Text>
                      {" "}
                      | <Text color="gray">[0]</Text>{" "}
                      <Text dimColor>Skip</Text>
                    </Text>
                  )}
                </Text>
              </Box>
            ) : (
              <Box justifyContent="center">
                <Text>
                  {pendingPrompt.buttons.map((button: string, i: number) => (
                    <Text key={i}>
                      <Text color="cyan">[{i + 1}]</Text> {button}
                      {i < pendingPrompt.buttons.length - 1 && " | "}
                    </Text>
                  ))}
                </Text>
              </Box>
            )}
          </TitledBox>
        ) : (
          <Box />
        )}
      </Box>

      {/* Middle Battle Area */}
      <Box justifyContent="center" alignItems="center" marginY={1}>
        <ActiveArea
          player="p1"
          name={myPlayer.a_name}
          level={myPlayer.a_level}
          hp={myPlayer.a_hp}
          cPower={myPlayer.a_c_power}
          tPower={myPlayer.a_t_power}
          xPower={myPlayer.a_x_power}
          xEffect={myPlayer.a_x_effect}
          specialty={myPlayer.a_speciality}
          dpTotal={myPlayer.dp_total}
          dpCount={myPlayer.dp_count}
          supportEffect={myPlayer.support_effect}
          supportCardName={myPlayer.support_card_name}
        />

        <Box marginX={4}>
          <Text bold color="yellow">
            VS
          </Text>
        </Box>

        <ActiveArea
          player="p2"
          name={opponentPlayer.a_name}
          level={opponentPlayer.a_level}
          hp={opponentPlayer.a_hp}
          cPower={opponentPlayer.a_c_power}
          tPower={opponentPlayer.a_t_power}
          xPower={opponentPlayer.a_x_power}
          xEffect={opponentPlayer.a_x_effect}
          specialty={opponentPlayer.a_speciality}
          dpTotal={opponentPlayer.dp_total}
          dpCount={opponentPlayer.dp_count}
          supportEffect={opponentPlayer.support_effect}
          supportCardName={opponentPlayer.support_card_name}
        />
      </Box>

      {/* My Area (Bottom - Always Blue) */}
      <TitledBox
        titles={["My Hand"]}
        flexDirection="column"
        borderStyle="round"
      >
        <Box justifyContent="flex-start">
          <Box marginRight={2} flexDirection="column">
            <Text>Deck: {myPlayer.deck_count}</Text>
            <Text>Trash: {myPlayer.trash_count}</Text>
          </Box>
          <HandArea cards={myHandCards} />
          <WinIndicator count={myPlayer.win_count} />
        </Box>

        <PlayerInfo
          name={myName}
          deckName={myDeckName}
          turnInfo={myPlayer.is_turn ? "YOUR TURN" : "WAITING"}
          phase={myPlayer.phase}
        />
      </TitledBox>

      {/* Phase Info */}
      <Box
        justifyContent="center"
        marginTop={1}
        borderStyle="single"
        borderColor="gray"
      >
        <Text color="magenta">{phase || "Waiting..."}</Text>
      </Box>
    </Box>
  );
};
