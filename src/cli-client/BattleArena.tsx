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
import type { IBattleState, IPlayerBattleState, IHandCardValue } from "../system/battle-state";

interface BattleArenaProps {
  p1Name: string;
  p2Name: string;
  p1DeckName: string;
  p2DeckName: string;
  battleState: IBattleState;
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
  const myHandCards = new Map<number, IHandCardValue>();
  Object.entries(myPlayer.handCards || {}).forEach(([slot, card]) => {
    myHandCards.set(parseInt(slot), card);
  });

  const opponentHandCards = new Map<number, IHandCardValue>();
  Object.entries(opponentPlayer.handCards || {}).forEach(([slot, card]) => {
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
      const card = myPlayer.handCards?.[slot];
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
          turnInfo={opponentPlayer.isTurn ? "THEIR TURN" : "WAITING"}
          phase={opponentPlayer.phase}
        />

        <Box marginTop={1} justifyContent="flex-end">
          <WinIndicator count={opponentPlayer.winCount} />
          <HandArea cards={opponentHandCards} />
          <Box marginLeft={2} flexDirection="column">
            <Text>Deck: {opponentPlayer.deckCount}</Text>
            <Text>Trash: {opponentPlayer.trashCount}</Text>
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
                  <Text color="red">[C]</Text> {myPlayer.activeDigimon.cAttack || "Circle"}: {myPlayer.activeDigimon.cPower} |{" "}
                  <Text color="green">[T]</Text> {myPlayer.activeDigimon.tAttack || "Triangle"}: {myPlayer.activeDigimon.tPower} |{" "}
                  <Text color="blue">[X]</Text> {myPlayer.activeDigimon.xAttack || "Cross"}: {myPlayer.activeDigimon.xPower}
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
          name={myPlayer.activeDigimon.name}
          level={myPlayer.activeDigimon.level}
          hp={myPlayer.activeDigimon.hp}
          cPower={myPlayer.activeDigimon.cPower}
          tPower={myPlayer.activeDigimon.tPower}
          xPower={myPlayer.activeDigimon.xPower}
          xEffect={myPlayer.activeDigimon.xEffect}
          specialty={myPlayer.activeDigimon.specialty}
          dpTotal={myPlayer.dpTotal}
          dpCount={myPlayer.dpCount}
          supportEffect={myPlayer.supportCard.effect}
          supportCardName={myPlayer.supportCard.cardName}
        />

        <Box marginX={4}>
          <Text bold color="yellow">
            VS
          </Text>
        </Box>

        <ActiveArea
          player="p2"
          name={opponentPlayer.activeDigimon.name}
          level={opponentPlayer.activeDigimon.level}
          hp={opponentPlayer.activeDigimon.hp}
          cPower={opponentPlayer.activeDigimon.cPower}
          tPower={opponentPlayer.activeDigimon.tPower}
          xPower={opponentPlayer.activeDigimon.xPower}
          xEffect={opponentPlayer.activeDigimon.xEffect}
          specialty={opponentPlayer.activeDigimon.specialty}
          dpTotal={opponentPlayer.dpTotal}
          dpCount={opponentPlayer.dpCount}
          supportEffect={opponentPlayer.supportCard.effect}
          supportCardName={opponentPlayer.supportCard.cardName}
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
            <Text>Deck: {myPlayer.deckCount}</Text>
            <Text>Trash: {myPlayer.trashCount}</Text>
          </Box>
          <HandArea cards={myHandCards} />
          <WinIndicator count={myPlayer.winCount} />
        </Box>

        <PlayerInfo
          name={myName}
          deckName={myDeckName}
          turnInfo={myPlayer.isTurn ? "YOUR TURN" : "WAITING"}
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
