/**
 * ActiveArea - Shows active Digimon with stats and DP
 */
import React from "react";
import { Box, Text } from "ink";
import { TitledBox } from "@mishieck/ink-titled-box";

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
  const getSpecialtyColor = (spec: string | null): string => {
    if (!spec || spec === "") return "white";
    switch (spec) {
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

  const specialtyColor = getSpecialtyColor(specialty);
  // Only show specialty color if we have a valid name
  const hasActiveDigimon = name && name !== "";
  const borderColor = hasActiveDigimon ? specialtyColor : "white";
  const mainTitle = hasActiveDigimon
    ? `[${level}] ${name}`
    : player === "p1"
    ? "My Digimon"
    : "Opponent Digimon";

  const dpBox = (
    <TitledBox
      key={`${player}-dp-${dpTotal}-${dpCount}`}
      titles={["DP"]}
      borderStyle="single"
      borderColor="white"
      width={12}
      height={8}
    >
      <Box flexDirection="column">
        <Text bold color="cyan">
          Total: {dpTotal}
        </Text>
        {/* First row - 4 dots */}
        <Text>
          {Array.from({ length: 4 }).map((_, i) => (
            <Text key={i} color={i < dpCount ? "yellow" : "gray"}>
              {i < dpCount ? "●" : "○"}
            </Text>
          ))}
        </Text>
        {/* Second row - 4 dots */}
        <Text>
          {Array.from({ length: 4 }).map((_, i) => {
            const dotIndex = i + 4;
            return (
              <Text key={dotIndex} color={dotIndex < dpCount ? "yellow" : "gray"}>
                {dotIndex < dpCount ? "●" : "○"}
              </Text>
            );
          })}
        </Text>
      </Box>
    </TitledBox>
  );

  const digimonBox = (
    <TitledBox
      key={`${player}-digimon-${mainTitle}-${hp}`}
      titles={[mainTitle]}
      borderStyle="single"
      borderColor={borderColor}
      width={24}
      height={8}
    >
      <Box flexDirection="column">
        {hasActiveDigimon ? (
          <>
            <Text>HP: {hp || 0}</Text>
            <Text><Text color="red">○</Text>: {cPower || 0}</Text>
            <Text><Text color="green">△</Text>: {tPower || 0}</Text>
            <Text><Text color="blue">✕</Text>: {xPower || 0}</Text>
            {xEffect && xEffect !== "None" && (
              <>
                <Text color="yellow">Effect:</Text>
                <Text color="yellow">  {xEffect.substring(0, 18)}</Text>
              </>
            )}
          </>
        ) : (
          <Box justifyContent="center" alignItems="center" height="100%">
            <Text dimColor>No Active Digimon</Text>
          </Box>
        )}
      </Box>
    </TitledBox>
  );

  const supportBox = (
    <TitledBox
      key={`${player}-support-${supportCardName}-${supportEffect}`}
      titles={["Support"]}
      borderStyle="single"
      borderColor="white"
      width={20}
      height={8}
    >
      <Box flexDirection="column">
        {supportEffect ? (
          <>
            <Text bold color="green">
              {supportCardName}
            </Text>
            <Text color="green" wrap="wrap">
              {supportEffect}
            </Text>
          </>
        ) : (
          <Box justifyContent="center" alignItems="center" height="100%">
            <Text dimColor>No Support</Text>
          </Box>
        )}
      </Box>
    </TitledBox>
  );

  return (
    <Box>
      {/* P1 (Me): DP - Digimon - Support */}
      {/* P2 (Opponent): Support - Digimon - DP */}
      {player === "p1" ? (
        <>
          {dpBox}
          {digimonBox}
          {supportBox}
        </>
      ) : (
        <>
          {supportBox}
          {digimonBox}
          {dpBox}
        </>
      )}
    </Box>
  );
};
