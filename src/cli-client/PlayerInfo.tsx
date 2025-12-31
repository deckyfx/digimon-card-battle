/**
 * PlayerInfo - Displays player name, deck name, and turn info
 */
import React from "react";
import { Box, Text } from "ink";

interface PlayerInfoProps {
  name: string;
  deckName: string;
  turnInfo: string;
  phase: string | null;
}

export const PlayerInfo: React.FC<PlayerInfoProps> = ({
  name,
  deckName,
  turnInfo,
  phase,
}) => {
  return (
    <Box justifyContent="space-between">
      <Box>
        <Text bold color="cyan">
          {name}
        </Text>
        <Text dimColor> | </Text>
        <Text color="gray">{deckName}</Text>
      </Box>
      <Box>
        <Text color={turnInfo === "YOUR TURN" ? "green" : "gray"}>{turnInfo}</Text>
        {phase && (
          <>
            <Text dimColor> | </Text>
            <Text color="yellow">{phase}</Text>
          </>
        )}
      </Box>
    </Box>
  );
};
