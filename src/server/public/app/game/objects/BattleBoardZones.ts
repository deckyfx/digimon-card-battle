import { CardPosition, type CardPosition as CardPositionType, CardOwner, type CardOwner as CardOwnerType, isInActive, isInDP } from "@game/types";
import type { CardInfoPosition } from "./BattleBoardTypes";

/**
 * UI Zone definitions for the battle board
 * All coordinates are absolute positions on the 1280x720 canvas
 */
export const UI_ZONES = {
  INFO_AREA_TOP: {
    x: 40,
    y: 5,
    width: 1192,
    height: 37,
    color: 0xff6b6b, // Red
    label: "Info Area (Top)",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  INFO_AREA_BOTTOM: {
    x: 40,
    y: 679,
    width: 1192,
    height: 37,
    color: 0x4ecdc4, // Teal
    label: "Info Area (Bottom)",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_INFO_1: {
    x: 130,
    y: 57,
    width: 515,
    height: 33,
    color: 0xf39c12, // Orange
    label: "Opponent Info 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_INFO_2: {
    x: 660,
    y: 57,
    width: 475,
    height: 33,
    color: 0xe67e22, // Dark Orange
    label: "Opponent Info 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_INFO_1: {
    x: 130,
    y: 630,
    width: 515,
    height: 33,
    color: 0x3498db, // Blue
    label: "Player Info 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_INFO_2: {
    x: 660,
    y: 630,
    width: 475,
    height: 33,
    color: 0x2980b9, // Dark Blue
    label: "Player Info 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  // Win indicators (3 per player, stacked vertically)
  OPPONENT_WIN_INDICATOR_1: {
    x: 131,
    y: 105,
    width: 116,
    height: 43,
    color: 0xe74c3c, // Bright Red
    label: "Opp Win 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_WIN_INDICATOR_2: {
    x: 131,
    y: 153,
    width: 116,
    height: 43,
    color: 0xc0392b, // Dark Red
    label: "Opp Win 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_WIN_INDICATOR_3: {
    x: 131,
    y: 202,
    width: 116,
    height: 43,
    color: 0xa93226, // Darker Red
    label: "Opp Win 3",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_WIN_INDICATOR_1: {
    x: 1018,
    y: 468,
    width: 116,
    height: 43,
    color: 0x27ae60, // Bright Green
    label: "Player Win 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_WIN_INDICATOR_2: {
    x: 1018,
    y: 517,
    width: 116,
    height: 43,
    color: 0x229954, // Dark Green
    label: "Player Win 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_WIN_INDICATOR_3: {
    x: 1018,
    y: 566,
    width: 116,
    height: 43,
    color: 0x1e8449, // Darker Green
    label: "Player Win 3",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  // Hand zones (4 cards each, normal size: 160x145)
  // Bounding box: x=277, y=131, width=683, height=146
  // end_x = 277 + 683 = 960, card_width=160
  // gap = (960 - 277 - 4*160) / 3 = (960 - 277 - 640) / 3 = 43 / 3 ≈ 14.33px
  OPPONENT_HAND_1: {
    x: 277, // Start position
    y: 107,
    width: 158, // CardDimensions.normal.width
    height: 146, // From bounding box
    color: 0x9b59b6, // Purple
    label: "Opp Hand 1",
    cardInfoPosition: "bottom" as CardInfoPosition,
  },
  OPPONENT_HAND_2: {
    x: 448,
    y: 107,
    width: 158,
    height: 146,
    color: 0x8e44ad, // Dark Purple
    label: "Opp Hand 2",
    cardInfoPosition: "bottom" as CardInfoPosition,
  },
  OPPONENT_HAND_3: {
    x: 620,
    y: 107,
    width: 158,
    height: 146,
    color: 0x7d3c98, // Darker Purple
    label: "Opp Hand 3",
    cardInfoPosition: "bottom" as CardInfoPosition,
  },
  OPPONENT_HAND_4: {
    x: 795,
    y: 107,
    width: 158,
    height: 146,
    color: 0x6c3483, // Darkest Purple
    label: "Opp Hand 4",
    cardInfoPosition: "bottom" as CardInfoPosition,
  },
  // Player hand bounding box: x=319, y=455, width=683, height=149
  // end_x = 319 + 683 = 1002, card_width=160
  // gap = (1002 - 319 - 4*160) / 3 = (1002 - 319 - 640) / 3 = 43 / 3 ≈ 14.33px
  PLAYER_HAND_1: {
    x: 319, // Start position
    y: 468,
    width: 158,
    height: 146,
    color: 0x1abc9c, // Turquoise
    label: "Player Hand 1",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  PLAYER_HAND_2: {
    x: 490,
    y: 468,
    width: 158,
    height: 146,
    color: 0x16a085, // Dark Turquoise
    label: "Player Hand 2",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  PLAYER_HAND_3: {
    x: 661,
    y: 468,
    width: 158,
    height: 146,
    color: 0x138d75, // Darker Turquoise
    label: "Player Hand 3",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  PLAYER_HAND_4: {
    x: 833,
    y: 468,
    width: 158,
    height: 146,
    color: 0x117a65, // Darkest Turquoise
    label: "Player Hand 4",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  // Deck & Trash piles (pilled state: rotated -90°)
  // CardDimensions.pilled: width=60, height=96, rotation=-90°
  // After rotation: visual width=96, visual height=60
  // Opponent bounding box: x=969, y=133, width=101, height=59
  OPPONENT_DECK_PILE: {
    x: 965,
    y: 108,
    width: 96, // Visual width after -90° rotation
    height: 60, // Visual height after -90° rotation
    color: 0xf1c40f, // Yellow
    label: "Opp Deck",
    cardInfoPosition: "bottom" as CardInfoPosition, // Opponent deck shows CardInfo at bottom
  },
  OPPONENT_TRASH_PILE: {
    x: 965,
    y: 186,
    width: 96,
    height: 60,
    color: 0xe67e22, // Dark Yellow/Orange
    label: "Opp Trash",
    cardInfoPosition: "bottom" as CardInfoPosition,
  },

  PLAYER_TRASH_PILE: {
    x: 205,
    y: 470,
    width: 96,
    height: 60,
    color: 0x2ecc71, // Green
    label: "Player Trash",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  PLAYER_DECK_PILE: {
    x: 208,
    y: 549, // Placeholder - to be measured
    width: 96,
    height: 60,
    color: 0x27ae60, // Dark Green
    label: "Player Deck",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  // Deck & Trash count displays
  OPPONENT_TRASH_COUNT: {
    x: 1075,
    y: 199, // Swapped with deck count
    width: 63,
    height: 35,
    color: 0xd35400, // Dark Orange
    label: "Opp Trash Cnt",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_DECK_COUNT: {
    x: 1075, // Same x as trash count
    y: 120, // Swapped with trash count
    width: 63,
    height: 35,
    color: 0xe67e22, // Orange
    label: "Opp Deck Cnt",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_TRASH_COUNT: {
    x: 129,
    y: 484, // Placeholder - to be measured
    width: 63,
    height: 35,
    color: 0x1abc9c, // Turquoise
    label: "Player Trash Cnt",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_DECK_COUNT: {
    x: 129,
    y: 562, // Placeholder - to be measured
    width: 63,
    height: 35,
    color: 0x16a085, // Dark Turquoise
    label: "Player Deck Cnt",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  // Turn indicators (vertical mirror)
  OPPONENT_TURN_INDICATOR: {
    x: 1162,
    y: 95,
    width: 84,
    height: 155,
    color: 0xe74c3c, // Red
    label: "Opp Turn",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_TURN_INDICATOR: {
    x: 1162,
    y: 472,
    width: 84,
    height: 155,
    color: 0x3498db, // Blue
    label: "Player Turn",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  // Support card slots (normal card size: 160x145)
  // Measured bounding box: x=478, y=329, width=165, height=167
  PLAYER_SUPPORT_SLOT: {
    x: 473,
    y: 320,
    width: 158, // CardDimensions.normal.width
    height: 146, // From bounding box
    color: 0x9b59b6, // Purple
    label: "Player Supp 1",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  OPPONENT_SUPPORT_SLOT: {
    x: 642,
    y: 283,
    width: 160,
    height: 145,
    color: 0x8e44ad, // Dark Purple
    label: "Opp Supp 1",
    cardInfoPosition: "top" as CardInfoPosition,
  },

  // Player Active Area - Elements that shift when support is revealed
  PLAYER_ACTIVE_DIGIMON_NAME: {
    x: 217,
    y: 266,
    width: 384,
    height: 20,
    color: 0x3498db, // Blue
    label: "Player Digi Name",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_COUNT: {
    x: 168,
    y: 294,
    width: 63,
    height: 35,
    color: 0xe74c3c, // Red
    label: "Player DP",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_PILE: {
    x: 162,
    y: 345,
    width: 75, // CardDimensions.stocked.width
    height: 70, // CardDimensions.stocked.height
    color: 0xf39c12, // Orange
    label: "Player DP Pile",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_1: {
    x: 166,
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c, // Turquoise
    label: "P DP 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_2: {
    x: 182,
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_3: {
    x: 198,
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 3",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_4: {
    x: 214,
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 4",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_5: {
    x: 166,
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 5",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_6: {
    x: 182,
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 6",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_7: {
    x: 198,
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 7",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_8: {
    x: 214,
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 8",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_ATTACK_C: {
    x: 315,
    y: 303,
    width: 115,
    height: 33,
    color: 0xe74c3c, // Red
    label: "P Atk C",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_ATTACK_T: {
    x: 315,
    y: 345,
    width: 115,
    height: 33,
    color: 0xc0392b, // Dark Red
    label: "P Atk T",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_ATTACK_X: {
    x: 315,
    y: 386,
    width: 115,
    height: 33,
    color: 0xa93226, // Darker Red
    label: "P Atk X",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_X_EFFECT: {
    x: 247,
    y: 424,
    width: 186,
    height: 26,
    color: 0x9b59b6, // Purple
    label: "P X Effect",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DIGIMON_CARD: {
    x: 441,
    y: 300,
    width: 170,
    height: 146,
    color: 0xf39c12, // Orange
    label: "P Digimon",
    cardInfoPosition: "top" as CardInfoPosition,
  },

  // Opponent Active Area - Elements that shift when support is revealed
  OPPONENT_ACTIVE_DIGIMON_NAME: {
    x: 663,
    y: 266,
    width: 384,
    height: 20,
    color: 0x2980b9, // Dark Blue
    label: "Opp Digi Name",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_COUNT: {
    x: 1035,
    y: 294,
    width: 63,
    height: 35,
    color: 0xc0392b, // Dark Red
    label: "Opp DP",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_PILE: {
    x: 1035,
    y: 345,
    width: 75,
    height: 70,
    color: 0xe67e22, // Dark Orange
    label: "Opp DP Pile",
    cardInfoPosition: "top" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_1: {
    x: 1039,
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085, // Dark Turquoise
    label: "O DP 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_2: {
    x: 1055,
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_3: {
    x: 1071,
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 3",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_4: {
    x: 1087,
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 4",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_5: {
    x: 1039,
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 5",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_6: {
    x: 1055,
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 6",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_7: {
    x: 1071,
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 7",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_8: {
    x: 1087,
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 8",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_ATTACK_C: {
    x: 911, // 916 - 5
    y: 303, // 313 - 10
    width: 118,
    height: 33,
    color: 0x3498db, // Blue
    label: "O Atk C",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_ATTACK_T: {
    x: 911,
    y: 345,
    width: 118,
    height: 33,
    color: 0x2980b9, // Dark Blue
    label: "O Atk T",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_ATTACK_X: {
    x: 911,
    y: 386,
    width: 118,
    height: 33,
    color: 0x1f618d, // Darker Blue
    label: "O Atk X",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_X_EFFECT: {
    x: 845,
    y: 424,
    width: 186,
    height: 26,
    color: 0x8e44ad, // Dark Purple
    label: "O X Effect",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DIGIMON_CARD: {
    x: 670, // Horizontal mirror: 1280 - 441 - 186 = 653
    y: 300,
    width: 170,
    height: 146,
    color: 0xe67e22, // Dark Orange
    label: "O Digimon",
    cardInfoPosition: "top" as CardInfoPosition,
  },
} as const;

/**
 * Get the zone key for a card based on its owner and position
 * @param owner - CardOwner
 * @param position - Card position
 * @returns Zone key or undefined
 */
export function getZoneKeyForPosition(
  owner: CardOwner,
  position: CardPosition,
): keyof typeof UI_ZONES | undefined {
  // Map position to zone key
  switch (position) {
    case CardPosition.Deck:
      return owner === CardOwner.Me ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    case CardPosition.Trash:
      return owner === CardOwner.Me ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    case CardPosition.Support:
      return owner === CardOwner.Me ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    case CardPosition.Hand0:
      return owner === CardOwner.Me ? "PLAYER_HAND_1" : "OPPONENT_HAND_1";
    case CardPosition.Hand1:
      return owner === CardOwner.Me ? "PLAYER_HAND_2" : "OPPONENT_HAND_2";
    case CardPosition.Hand2:
      return owner === CardOwner.Me ? "PLAYER_HAND_3" : "OPPONENT_HAND_3";
    case CardPosition.Hand3:
      return owner === CardOwner.Me ? "PLAYER_HAND_4" : "OPPONENT_HAND_4";
    case CardPosition.Active0:
    case CardPosition.Active1:
    case CardPosition.Active2:
      return owner === CardOwner.Me
        ? "PLAYER_ACTIVE_DIGIMON_CARD"
        : "OPPONENT_ACTIVE_DIGIMON_CARD";
    case CardPosition.Dp0:
    case CardPosition.Dp1:
    case CardPosition.Dp2:
    case CardPosition.Dp3:
    case CardPosition.Dp4:
    case CardPosition.Dp5:
    case CardPosition.Dp6:
    case CardPosition.Dp7:
      return owner === CardOwner.Me ? "PLAYER_ACTIVE_DP_PILE" : "OPPONENT_ACTIVE_DP_PILE";
    default:
      throw new Error(`Invalid CardPosition: ${position satisfies never}`);
  }
}
