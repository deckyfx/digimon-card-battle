/**
 * WinIndicator - Shows win progress with oval green lamps (0/3, 1/3, 2/3, 3/3)
 */
import React from "react";
import { Box, Text } from "ink";

interface WinIndicatorProps {
  count: number;
}

export const WinIndicator: React.FC<WinIndicatorProps> = ({ count }) => {
  return (
    <Box flexDirection="column">
      <Text dimColor>Wins</Text>
      {[1, 2, 3].map((win) => (
        <Box
          key={win}
          borderStyle="round"
          borderColor={win <= count ? "green" : "gray"}
          width={6}
          height={1}
          justifyContent="center"
          alignItems="center"
          marginBottom={1}
        >
          <Text bold color={win <= count ? "green" : "gray"}>
            {win <= count ? "●" : "○"}
          </Text>
        </Box>
      ))}
    </Box>
  );
};
