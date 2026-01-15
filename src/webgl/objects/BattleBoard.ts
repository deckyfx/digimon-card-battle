import Phaser from "phaser";
import { BattleBoardEventBus } from "../eventBuses/BattleBoardEventBus";
import { useBattleBoardStore } from "../store/battleBoardStore";
import { FONTS } from "../loaders/fontAssets";
import { type Card as CardData } from "../loaders/cardData";
import { Card } from "./Card";
import { CardInfo } from "./CardInfo";
import { TurnIndicator } from "./TurnIndicator";
import { SHOW_DEBUG_BATTLE_BOARD_ZONES } from "../config";

/**
 * Card ownership type
 */
export type CardOwner = "player" | "opponent";

/**
 * Card position type - where the card currently is
 */
export type CardPosition =
  | "deck"
  | "trash"
  | "hand-0" | "hand-1" | "hand-2" | "hand-3"
  | "active-0" | "active-1" | "active-2"
  | "dp-0" | "dp-1" | "dp-2" | "dp-3" | "dp-4" | "dp-5" | "dp-6" | "dp-7"
  | "support";

/**
 * Client-side card data with ownership and position info
 */
export interface ClientCard {
  unique_id: string; // Unique identifier for this card instance (e.g., "player-0", "opponent-15")
  cardData: CardData;
  owner: CardOwner;
  position: CardPosition;
  cardObject?: Card; // Reference to the Phaser Card object when rendered
}

/**
 * CardInfo position type for zones
 */
export type CardInfoPosition = "top" | "bottom" | "none";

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
    cardInfoPosition: "bottom" as CardInfoPosition, // Show blank "???" info for face-down cards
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
    x: 168, // 171 - 3
    y: 425, // 427 - 2
    width: 14,
    height: 10,
    color: 0x1abc9c, // Turquoise
    label: "P DP 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_2: {
    x: 184, // 187 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_3: {
    x: 200, // 203 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 3",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_4: {
    x: 216, // 219 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 4",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_5: {
    x: 168, // 171 - 3
    y: 438, // 440 - 2
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 5",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_6: {
    x: 184, // 187 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 6",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_7: {
    x: 200, // 203 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 7",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_DP_INDICATOR_8: {
    x: 216, // 219 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 8",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  PLAYER_ACTIVE_ATTACK_C: {
    x: 315, // 318 - 5
    y: 303, // 313 - 10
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
    x: 1041, // 1047 - 6
    y: 425, // 427 - 2
    width: 14,
    height: 10,
    color: 0x16a085, // Dark Turquoise
    label: "O DP 1",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_2: {
    x: 1057, // 1063 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 2",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_3: {
    x: 1073, // 1079 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 3",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_4: {
    x: 1089, // 1095 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 4",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_5: {
    x: 1041, // 1047 - 6
    y: 438, // 440 - 2
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 5",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_6: {
    x: 1057, // 1063 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 6",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_7: {
    x: 1073, // 1079 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 7",
    cardInfoPosition: "none" as CardInfoPosition,
  },
  OPPONENT_ACTIVE_DP_INDICATOR_8: {
    x: 1089, // 1095 - 6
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
 * BattleBoard - Main game board container
 * Manages the rendering and layout of the entire battle board with state-based animations
 *
 * Layer structure (5 layers):
 * - Layer 0: Base background (always visible)
 * - Layer 1: Mask for P1 area (hidden when support collapsed, visible when P1 support revealed)
 * - Layer 2: Mask for P2 area (hidden when support collapsed, visible when P2 support revealed)
 * - Layer 3: P1 active area (slides left -100px in p1-support to reveal support slots)
 * - Layer 4: P2 active area (slides right +100px in p2-support to reveal support slots)
 */
export class BattleBoard extends Phaser.GameObjects.Container {
  // Board dimensions (16:9 aspect ratio)
  private readonly boardWidth = 1280;
  private readonly boardHeight = 720;

  // Animation constants
  private readonly SLIDE_DISTANCE = 160; // Distance to slide active areas when revealing support
  private readonly ACTIVE_STACK_OFFSET = 10; // Horizontal offset for stacked active cards (increments right for player, left for opponent)

  // Visual elements - Layered rendering (5 layers)
  private layer0?: Phaser.GameObjects.Image; // Base background
  private layer1?: Phaser.GameObjects.Image; // Mask for P1 area
  private layer2?: Phaser.GameObjects.Image; // Mask for P2 area
  private layer3?: Phaser.GameObjects.Image; // P1 active area
  private layer4?: Phaser.GameObjects.Image; // P2 active area
  private boardGraphics?: Phaser.GameObjects.Graphics;
  private zoneGraphics?: Phaser.GameObjects.Graphics; // Debug zone visualization
  private zoneLabels: Phaser.GameObjects.Text[] = []; // Zone label text objects

  // Info text objects
  private infoTopText?: Phaser.GameObjects.Text;
  private infoBottomText?: Phaser.GameObjects.Text;
  private opponentInfo1Text?: Phaser.GameObjects.Text;
  private opponentInfo2Text?: Phaser.GameObjects.Text;
  private playerInfo1Text?: Phaser.GameObjects.Text;
  private playerInfo2Text?: Phaser.GameObjects.Text;

  // Deck count text objects
  private playerDeckCountText?: Phaser.GameObjects.Text;
  private opponentDeckCountText?: Phaser.GameObjects.Text;
  private playerTrashCountText?: Phaser.GameObjects.Text;
  private opponentTrashCountText?: Phaser.GameObjects.Text;

  // DP total text objects
  private playerDPTotalText?: Phaser.GameObjects.Text;
  private opponentDPTotalText?: Phaser.GameObjects.Text;

  // Active digimon name and X effect texts
  private playerActiveDigimonNameText?: Phaser.GameObjects.Text;
  private opponentActiveDigimonNameText?: Phaser.GameObjects.Text;
  private playerActiveXEffectText?: Phaser.GameObjects.Text;
  private opponentActiveXEffectText?: Phaser.GameObjects.Text;

  // Active attack power texts
  private playerAttackCText?: Phaser.GameObjects.Text;
  private playerAttackTText?: Phaser.GameObjects.Text;
  private playerAttackXText?: Phaser.GameObjects.Text;
  private opponentAttackCText?: Phaser.GameObjects.Text;
  private opponentAttackTText?: Phaser.GameObjects.Text;
  private opponentAttackXText?: Phaser.GameObjects.Text;

  // Current attack power values (for animation)
  private playerCurrentAttackC: number = 0;
  private playerCurrentAttackT: number = 0;
  private playerCurrentAttackX: number = 0;
  private opponentCurrentAttackC: number = 0;
  private opponentCurrentAttackT: number = 0;
  private opponentCurrentAttackX: number = 0;

  // Attack power animation tweens
  private playerAttackCTween?: Phaser.Tweens.Tween;
  private playerAttackTTween?: Phaser.Tweens.Tween;
  private playerAttackXTween?: Phaser.Tweens.Tween;
  private opponentAttackCTween?: Phaser.Tweens.Tween;
  private opponentAttackTTween?: Phaser.Tweens.Tween;
  private opponentAttackXTween?: Phaser.Tweens.Tween;

  // DP indicator graphics (8 indicators per player)
  private playerDPIndicators: Phaser.GameObjects.Graphics[] = [];
  private opponentDPIndicators: Phaser.GameObjects.Graphics[] = [];

  // Current displayed DP values (for animation)
  private playerCurrentDP: number = 0;
  private opponentCurrentDP: number = 0;

  // DP animation tweens (to cancel if new animation starts)
  private playerDPTween?: Phaser.Tweens.Tween;
  private opponentDPTween?: Phaser.Tweens.Tween;

  // Card Groups for automatic depth management
  private playerDeckGroup?: Phaser.GameObjects.Group;
  private opponentDeckGroup?: Phaser.GameObjects.Group;
  private playerTrashGroup?: Phaser.GameObjects.Group;
  private opponentTrashGroup?: Phaser.GameObjects.Group;
  private playerHandGroup?: Phaser.GameObjects.Group;
  private opponentHandGroup?: Phaser.GameObjects.Group;
  private playerDPGroup?: Phaser.GameObjects.Group;
  private opponentDPGroup?: Phaser.GameObjects.Group;
  private playerActiveGroup?: Phaser.GameObjects.Group;
  private opponentActiveGroup?: Phaser.GameObjects.Group;

  // Board state management
  private playerSupportVisible: boolean = false;
  private opponentSupportVisible: boolean = false;
  private isTransitioning: boolean = false;

  // Turn indicator
  private turnIndicator?: TurnIndicator;
  private currentTurn: "player" | "opponent" = "player";

  // Zone plotting helpers (for debugging - relative to board position)
  private zonePlottingGraphics?: Phaser.GameObjects.Graphics;
  private isDraggingZone: boolean = false;
  private zoneDragStartX: number = 0;
  private zoneDragStartY: number = 0;

  // Debug visualization (configured via config.ts)
  private zonesVisible: boolean = SHOW_DEBUG_BATTLE_BOARD_ZONES;

  // CardInfo reference for showing card details on hover
  private cardInfo?: CardInfo;

  // Client-side card collections (30 cards each)
  // Each card knows its owner and position
  private playerCards: ClientCard[] = [];
  private opponentCards: ClientCard[] = [];

  // Derived counts from card positions
  private get playerDeckCount(): number {
    return this.playerCards.filter((c) => c.position === "deck").length;
  }
  private get opponentDeckCount(): number {
    return this.opponentCards.filter((c) => c.position === "deck").length;
  }
  private get playerTrashCount(): number {
    return this.playerCards.filter((c) => c.position === "trash").length;
  }
  private get opponentTrashCount(): number {
    return this.opponentCards.filter((c) => c.position === "trash").length;
  }
  private get playerDPCount(): number {
    return this.playerCards.filter((c) => c.position.startsWith("dp-")).length;
  }
  private get opponentDPCount(): number {
    return this.opponentCards.filter((c) => c.position.startsWith("dp-")).length;
  }
  private get playerHandCount(): number {
    return this.playerCards.filter((c) => c.position.startsWith("hand-")).length;
  }
  private get opponentHandCount(): number {
    return this.opponentCards.filter((c) => c.position.startsWith("hand-")).length;
  }

  // Game state - Data (synced with Zustand)
  private infoTop: string = "Battle Arena";
  private infoBottom: string = "Press Ready to Start";
  private opponentInfo1: string = "Opponent";
  private opponentInfo2: string = "Deck: Unknown";
  private playerInfo1: string = "Player";
  private playerInfo2: string = "Deck: Starter Deck";
  private playerIsTurn: boolean = false;
  private opponentIsTurn: boolean = false;

  // Win counts
  private playerWinCount: number = 0;
  private opponentWinCount: number = 0;

  constructor(scene: Phaser.Scene, x: number = 0, y: number = 0) {
    super(scene, x, y);

    this.initializeBoard();
    this.setupEventListeners();

    // Add to scene's display list
    scene.add.existing(this as unknown as Phaser.GameObjects.GameObject);
  }

  /**
   * Set CardInfo reference for showing card details
   * @param cardInfo - CardInfo object instance
   */
  public setCardInfo(cardInfo: CardInfo): void {
    this.cardInfo = cardInfo;
    console.log("✅ [BattleBoard] CardInfo connected for card highlighting");
  }

  /**
   * Show CardInfo for a specific card based on its zone position
   * @param card - ClientCard to display
   */
  private showCardInfoForCard(card: ClientCard): void {
    console.log(`🔍 [BattleBoard] showCardInfoForCard called for ${card.cardData.name}`);

    if (!this.cardInfo) {
      console.warn(`⚠️ [BattleBoard] No cardInfo reference!`);
      return;
    }

    if (!card.cardObject) {
      console.warn(`⚠️ [BattleBoard] No cardObject for ${card.cardData.name}!`);
      return;
    }

    // Get the zone key for this card's position
    const zoneKey = this.getZoneKeyForPosition(card.owner, card.position);
    console.log(`📍 [BattleBoard] Zone key for ${card.position}: ${zoneKey}`);

    if (!zoneKey) {
      console.warn(`⚠️ [BattleBoard] No zone key found for position: ${card.position}`);
      return;
    }

    const zone = UI_ZONES[zoneKey];
    const cardInfoPosition = zone.cardInfoPosition;
    console.log(`📍 [BattleBoard] Zone cardInfoPosition: ${cardInfoPosition}`);

    // Only show if the zone has a valid cardInfoPosition (not "none")
    if (cardInfoPosition === "none") {
      console.log(`⏭️ [BattleBoard] Skipping CardInfo display for zone with position "none"`);
      return;
    }

    // Set the CardInfo display mode
    console.log(`✨ [BattleBoard] Setting CardInfo display mode to: ${cardInfoPosition}`);
    this.cardInfo.setDisplayMode(cardInfoPosition);

    // Check if card is face up - prevent peeking at face-down cards!
    const isFaceUp = card.cardObject.isFaceUpState();
    console.log(`🔍 [BattleBoard] Card face state: ${isFaceUp ? "face up" : "face down"}`);

    if (!isFaceUp) {
      // Face-down card: Show blank data with mystery text for support cards
      const isSupport = card.position === "support";
      const blankCardData = this.createBlankCardData(isSupport);
      console.log(`🔒 [BattleBoard] Showing blank CardInfo for face-down card (support: ${isSupport})`);
      this.cardInfo.setCardData(blankCardData);
    } else {
      // Face-up card: Show real data
      console.log(`✨ [BattleBoard] Setting CardInfo card data: ${card.cardData.name}`);
      this.cardInfo.setCardData(card.cardData);
    }

    console.log(`📄 [BattleBoard] Showing CardInfo for ${isFaceUp ? card.cardData.name : "hidden card"} at ${cardInfoPosition}`);
  }

  /**
   * Create blank card data for face-down cards
   * @param isSupport - Whether this is a support card (shows mystery text)
   * @returns Blank CardData object
   */
  private createBlankCardData(isSupport: boolean): CardData {
    return {
      type: "digimon",
      name: "???",
      number: "???",
      level: "???",
      specialty: "Fire",
      hp: 0,
      dpr: 0,
      dpb: 0,
      cAttack: "",
      cPow: 0,
      tAttack: "",
      tPow: 0,
      xAttack: "",
      xPow: 0,
      xEffect: "",
      xEffectSpeed: 0,
      support: isSupport
        ? "All Or Nothing! This card effect is mystery until it revealed."
        : "",
      supportSpeed: 0,
      isPartner: false,
      imgSrc: "",
      isDigimon: true,
      isOption: false,
    };
  }

  /**
   * Hide CardInfo
   */
  private hideCardInfo(): void {
    if (!this.cardInfo) return;
    this.cardInfo.setDisplayMode("hidden");
  }

  /**
   * Get the zone key for a card based on its owner and position
   * @param owner - Card owner ("player" | "opponent")
   * @param position - Card position
   * @returns Zone key or undefined
   */
  private getZoneKeyForPosition(owner: CardOwner, position: CardPosition): keyof typeof UI_ZONES | undefined {
    // Map position to zone key
    if (position === "deck") {
      return owner === "player" ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    }
    if (position === "trash") {
      return owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    }
    if (position === "support") {
      return owner === "player" ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    }
    if (position === "hand-0") {
      return owner === "player" ? "PLAYER_HAND_1" : "OPPONENT_HAND_1";
    }
    if (position === "hand-1") {
      return owner === "player" ? "PLAYER_HAND_2" : "OPPONENT_HAND_2";
    }
    if (position === "hand-2") {
      return owner === "player" ? "PLAYER_HAND_3" : "OPPONENT_HAND_3";
    }
    if (position === "hand-3") {
      return owner === "player" ? "PLAYER_HAND_4" : "OPPONENT_HAND_4";
    }
    if (position.startsWith("active-")) {
      return owner === "player" ? "PLAYER_ACTIVE_DIGIMON_CARD" : "OPPONENT_ACTIVE_DIGIMON_CARD";
    }
    if (position.startsWith("dp-")) {
      return owner === "player" ? "PLAYER_ACTIVE_DP_PILE" : "OPPONENT_ACTIVE_DP_PILE";
    }

    return undefined;
  }

  /**
   * Initialize the battle board
   */
  private initializeBoard(): void {
    console.log("🎮 [BattleBoard] Initializing battle board...");

    // Create card groups for depth management
    this.createCardGroups();

    // Draw background or load board image
    this.createBackground();

    // Render zone visualizations for debugging (only if enabled)
    if (this.zonesVisible) {
      this.renderZones();
    }

    // Create info text displays
    this.createInfoTexts();

    // Create turn indicator
    this.createTurnIndicator();

    console.log("✅ [BattleBoard] Board initialized");
  }

  /**
   * Create Phaser Groups for each card pile
   * Groups automatically manage depth order of cards
   */
  private createCardGroups(): void {
    // Player groups
    this.playerDeckGroup = this.scene.add.group();
    this.playerTrashGroup = this.scene.add.group();
    this.playerHandGroup = this.scene.add.group();
    this.playerDPGroup = this.scene.add.group();
    this.playerActiveGroup = this.scene.add.group();

    // Opponent groups
    this.opponentDeckGroup = this.scene.add.group();
    this.opponentTrashGroup = this.scene.add.group();
    this.opponentHandGroup = this.scene.add.group();
    this.opponentDPGroup = this.scene.add.group();
    this.opponentActiveGroup = this.scene.add.group();

    console.log("✅ [BattleBoard] Card groups created");
  }

  /**
   * Get the appropriate card group based on owner and position
   */
  private getCardGroup(owner: CardOwner, position: CardPosition): Phaser.GameObjects.Group | undefined {
    if (position === "deck") {
      return owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    } else if (position === "trash") {
      return owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
    } else if (position.startsWith("hand-")) {
      return owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
    } else if (position.startsWith("dp-")) {
      return owner === "player" ? this.playerDPGroup : this.opponentDPGroup;
    } else if (position.startsWith("active-")) {
      return owner === "player" ? this.playerActiveGroup : this.opponentActiveGroup;
    }
    return undefined;
  }

  /**
   * Setup EventBus listeners for state synchronization
   */
  private setupEventListeners(): void {
    console.log("🎮 [BattleBoard] Setting up EventBus listeners...");

    // Info area events
    BattleBoardEventBus.on("board:setInfoTop", (info) => {
      this.infoTop = info;
      useBattleBoardStore.getState().setInfoTop(info);
      if (this.infoTopText) {
        this.infoTopText.setText(info);
      }
      console.log(`[BattleBoard] InfoTop updated: ${info}`);
    });

    BattleBoardEventBus.on("board:setInfoBottom", (info) => {
      this.infoBottom = info;
      useBattleBoardStore.getState().setInfoBottom(info);
      if (this.infoBottomText) {
        this.infoBottomText.setText(info);
      }
      console.log(`[BattleBoard] InfoBottom updated: ${info}`);
    });

    BattleBoardEventBus.on("board:setOpponentInfo1", (info) => {
      this.opponentInfo1 = info;
      useBattleBoardStore.getState().setOpponentInfo1(info);
      if (this.opponentInfo1Text) {
        this.opponentInfo1Text.setText(info);
      }
      console.log(`[BattleBoard] OpponentInfo1 updated: ${info}`);
    });

    BattleBoardEventBus.on("board:setOpponentInfo2", (info) => {
      this.opponentInfo2 = info;
      useBattleBoardStore.getState().setOpponentInfo2(info);
      if (this.opponentInfo2Text) {
        this.opponentInfo2Text.setText(info);
      }
      console.log(`[BattleBoard] OpponentInfo2 updated: ${info}`);
    });

    BattleBoardEventBus.on("board:setPlayerInfo1", (info) => {
      this.playerInfo1 = info;
      useBattleBoardStore.getState().setPlayerInfo1(info);
      if (this.playerInfo1Text) {
        this.playerInfo1Text.setText(info);
      }
      console.log(`[BattleBoard] PlayerInfo1 updated: ${info}`);
    });

    BattleBoardEventBus.on("board:setPlayerInfo2", (info) => {
      this.playerInfo2 = info;
      useBattleBoardStore.getState().setPlayerInfo2(info);
      if (this.playerInfo2Text) {
        this.playerInfo2Text.setText(info);
      }
      console.log(`[BattleBoard] PlayerInfo2 updated: ${info}`);
    });

    // Turn events
    BattleBoardEventBus.on("board:setPlayerTurn", (isTurn) => {
      this.playerIsTurn = isTurn;
      useBattleBoardStore.getState().setPlayerTurn(isTurn);
      console.log(`[BattleBoard] Player turn: ${isTurn}`);
    });

    BattleBoardEventBus.on("board:setOpponentTurn", (isTurn) => {
      this.opponentIsTurn = isTurn;
      useBattleBoardStore.getState().setOpponentTurn(isTurn);
      console.log(`[BattleBoard] Opponent turn: ${isTurn}`);
    });

    // Turn indicator switch event
    BattleBoardEventBus.on("board:switchTurn", (turn) => {
      this.switchTurn(turn);
    });

    // Deck array events
    BattleBoardEventBus.on("board:setPlayerDeck", (cards: CardData[]) => {
      console.log(`[BattleBoard] Player deck set: ${cards.length} cards`);

      // Initialize and render player cards
      this.initializePlayerCards(cards);
      this.renderPlayerCards();

      // Update deck count text and store
      useBattleBoardStore.getState().setPlayerDeckCount(this.playerDeckCount);
      this.updateDeckCountText();
    });

    BattleBoardEventBus.on("board:setOpponentDeck", (cards: CardData[]) => {
      console.log(`[BattleBoard] Opponent deck set: ${cards.length} cards`);

      // Initialize and render opponent cards
      this.initializeOpponentCards(cards);
      this.renderOpponentCards();

      // Update deck count text and store
      useBattleBoardStore.getState().setOpponentDeckCount(this.opponentDeckCount);
      this.updateDeckCountText();
    });


    // Support visibility events
    BattleBoardEventBus.on("board:setPlayerSupport", (visible) => {
      this.setPlayerSupportVisible(visible);
    });

    BattleBoardEventBus.on("board:setOpponentSupport", (visible) => {
      this.setOpponentSupportVisible(visible);
    });

    // Debug zone visibility event
    BattleBoardEventBus.on("board:setZonesVisible", (visible) => {
      this.setZonesVisible(visible);
    });

    // Draw card events
    BattleBoardEventBus.on("board:drawPlayerCard", () => {
      this.drawCardToHand("player");
    });

    BattleBoardEventBus.on("board:drawOpponentCard", () => {
      this.drawCardToHand("opponent");
    });

    // Draw card to specific hand position events (for debug)
    BattleBoardEventBus.on("board:drawPlayerCardToHand", (target: CardPosition) => {
      this.drawCardToHandTarget("player", target);
    });

    BattleBoardEventBus.on("board:drawOpponentCardToHand", (target: CardPosition) => {
      this.drawCardToHandTarget("opponent", target);
    });

    // Trash card events
    BattleBoardEventBus.on("board:trashPlayerCard", (source: CardPosition) => {
      this.trashCard("player", source);
    });

    BattleBoardEventBus.on("board:trashOpponentCard", (source: CardPosition) => {
      this.trashCard("opponent", source);
    });

    // Move to DP events
    BattleBoardEventBus.on("board:moveToDPPlayerCard", (source: CardPosition) => {
      this.moveToDPCard("player", source);
    });

    BattleBoardEventBus.on("board:moveToDPOpponentCard", (source: CardPosition) => {
      this.moveToDPCard("opponent", source);
    });

    // Move DP to trash events
    BattleBoardEventBus.on("board:moveDPToTrashPlayer", () => {
      this.moveDPToTrash("player");
    });

    BattleBoardEventBus.on("board:moveDPToTrashOpponent", () => {
      this.moveDPToTrash("opponent");
    });

    // Move trash to deck events
    BattleBoardEventBus.on("board:moveTrashToDeckPlayer", () => {
      this.moveTrashToDeck("player");
    });

    BattleBoardEventBus.on("board:moveTrashToDeckOpponent", () => {
      this.moveTrashToDeck("opponent");
    });

    // Move deck to trash events
    BattleBoardEventBus.on("board:moveDeckToTrashPlayer", () => {
      this.moveDeckToTrash("player");
    });

    BattleBoardEventBus.on("board:moveDeckToTrashOpponent", () => {
      this.moveDeckToTrash("opponent");
    });

    // Move DP to hand events (cycle)
    BattleBoardEventBus.on("board:moveDPToHandPlayer", () => {
      this.moveDPToHand("player");
    });

    BattleBoardEventBus.on("board:moveDPToHandOpponent", () => {
      this.moveDPToHand("opponent");
    });

    // Move hand to support events
    BattleBoardEventBus.on("board:moveHandToSupportPlayer", (source: CardPosition) => {
      this.moveHandToSupport("player", source);
    });

    BattleBoardEventBus.on("board:moveHandToSupportOpponent", (source: CardPosition) => {
      this.moveHandToSupport("opponent", source);
    });

    // Move deck to support events
    BattleBoardEventBus.on("board:moveDeckToSupportPlayer", () => {
      this.moveDeckToSupport("player");
    });

    BattleBoardEventBus.on("board:moveDeckToSupportOpponent", () => {
      this.moveDeckToSupport("opponent");
    });

    // Move support to trash events
    BattleBoardEventBus.on("board:moveSupportToTrashPlayer", () => {
      this.moveSupportToTrash("player");
    });

    BattleBoardEventBus.on("board:moveSupportToTrashOpponent", () => {
      this.moveSupportToTrash("opponent");
    });

    // Move support to hand events (cycle)
    BattleBoardEventBus.on("board:moveSupportToHandPlayer", () => {
      this.moveSupportToHand("player");
    });

    BattleBoardEventBus.on("board:moveSupportToHandOpponent", () => {
      this.moveSupportToHand("opponent");
    });

    // Move support to deck events
    BattleBoardEventBus.on("board:moveSupportToDeckPlayer", () => {
      this.moveSupportToDeck("player");
    });

    BattleBoardEventBus.on("board:moveSupportToDeckOpponent", () => {
      this.moveSupportToDeck("opponent");
    });

    // Flip support card events
    BattleBoardEventBus.on("board:flipSupportPlayer", () => {
      this.flipSupport("player");
    });

    BattleBoardEventBus.on("board:flipSupportOpponent", () => {
      this.flipSupport("opponent");
    });

    // Move hand to active events
    BattleBoardEventBus.on("board:moveHandToActivePlayer", (source: CardPosition) => {
      this.moveHandToActive("player", source);
    });

    BattleBoardEventBus.on("board:moveHandToActiveOpponent", (source: CardPosition) => {
      this.moveHandToActive("opponent", source);
    });

    // Move active to trash events
    BattleBoardEventBus.on("board:moveActiveToTrashPlayer", () => {
      this.moveActiveToTrash("player");
    });

    BattleBoardEventBus.on("board:moveActiveToTrashOpponent", () => {
      this.moveActiveToTrash("opponent");
    });

    // HP update events (updates top active card HP)
    BattleBoardEventBus.on("board:setPlayerActiveHP", (hp: number) => {
      this.setActiveHP("player", hp);
    });

    BattleBoardEventBus.on("board:setOpponentActiveHP", (hp: number) => {
      this.setActiveHP("opponent", hp);
    });

    // Attack power manual update events (for debug/testing)
    BattleBoardEventBus.on("board:setPlayerAttackC", (value: number) => {
      this.setAttackPower("player", "C", value);
    });

    BattleBoardEventBus.on("board:setPlayerAttackT", (value: number) => {
      this.setAttackPower("player", "T", value);
    });

    BattleBoardEventBus.on("board:setPlayerAttackX", (value: number) => {
      this.setAttackPower("player", "X", value);
    });

    BattleBoardEventBus.on("board:setOpponentAttackC", (value: number) => {
      this.setAttackPower("opponent", "C", value);
    });

    BattleBoardEventBus.on("board:setOpponentAttackT", (value: number) => {
      this.setAttackPower("opponent", "T", value);
    });

    BattleBoardEventBus.on("board:setOpponentAttackX", (value: number) => {
      this.setAttackPower("opponent", "X", value);
    });

    // Card hover events for CardInfo integration
    BattleBoardEventBus.on("card:hovered", (data) => {
      console.log(`🖱️ [BattleBoard] Card hovered: ${data.unique_id}`);

      // Find the card by unique_id (handles duplicate cards in deck)
      const card = [...this.playerCards, ...this.opponentCards].find(c => c.unique_id === data.unique_id);

      if (card) {
        this.showCardInfoForCard(card);
      } else {
        console.warn(`⚠️ [BattleBoard] Card not found: ${data.unique_id}`);
      }
    });

    BattleBoardEventBus.on("card:unhovered", () => {
      console.log(`🖱️ [BattleBoard] Card unhovered`);
      this.hideCardInfo();
    });

    console.log("✅ [BattleBoard] EventBus listeners ready");
  }

  /**
   * Helper methods to get cards by position
   */
  private getPlayerDeckCards(): ClientCard[] {
    return this.playerCards.filter((c) => c.position === "deck");
  }
  private getOpponentDeckCards(): ClientCard[] {
    return this.opponentCards.filter((c) => c.position === "deck");
  }
  private getPlayerHandCards(): ClientCard[] {
    return this.playerCards.filter((c) => c.position.startsWith("hand-"));
  }
  private getOpponentHandCards(): ClientCard[] {
    return this.opponentCards.filter((c) => c.position.startsWith("hand-"));
  }
  private getPlayerCard(position: CardPosition): ClientCard | undefined {
    return this.playerCards.find((c) => c.position === position);
  }
  private getOpponentCard(position: CardPosition): ClientCard | undefined {
    return this.opponentCards.find((c) => c.position === position);
  }

  /**
   * Initialize player card collection from deck data
   */
  private initializePlayerCards(playerDeck: CardData[]): void {
    console.log("🎴 [BattleBoard] Initializing player card collection...");

    // Initialize player cards (30 cards) with unique IDs
    this.playerCards = playerDeck.map((cardData, index) => ({
      unique_id: `player-${index}`, // Unique ID for this card instance
      cardData,
      owner: "player" as CardOwner,
      position: "deck" as CardPosition,
      cardObject: undefined,
    }));

    console.log(`✅ [BattleBoard] Initialized ${this.playerCards.length} player cards`);
  }

  /**
   * Initialize opponent card collection from deck data
   */
  private initializeOpponentCards(opponentDeck: CardData[]): void {
    console.log("🎴 [BattleBoard] Initializing opponent card collection...");

    // Initialize opponent cards (30 cards) with unique IDs
    this.opponentCards = opponentDeck.map((cardData, index) => ({
      unique_id: `opponent-${index}`, // Unique ID for this card instance
      cardData,
      owner: "opponent" as CardOwner,
      position: "deck" as CardPosition,
      cardObject: undefined,
    }));

    console.log(`✅ [BattleBoard] Initialized ${this.opponentCards.length} opponent cards`);
  }

  /**
   * Get position coordinates for a card based on its position type
   * Uses actual UI_ZONES coordinates and calculates center point
   * @param position - The card position (deck, hand-0, active-1, etc.)
   * @param owner - Who owns the card (player or opponent)
   * @returns {x, y} coordinates for the card (center point of zone)
   */
  private getCardPosition(position: CardPosition, owner: CardOwner): { x: number; y: number } {
    // Helper to calculate center point of zone with optional offset
    const getCenter = (zone: { x: number; y: number; width: number; height: number }, xOffset: number = 0) => ({
      x: zone.x + zone.width / 2 + xOffset,
      y: zone.y + zone.height / 2,
    });

    // Player positions (bottom area)
    if (owner === "player") {
      if (position === "deck") return getCenter(UI_ZONES.PLAYER_DECK_PILE);
      if (position === "trash") return getCenter(UI_ZONES.PLAYER_TRASH_PILE);
      if (position === "support") return getCenter(UI_ZONES.PLAYER_SUPPORT_SLOT);

      // Hand positions (4 slots)
      if (position === "hand-0") return getCenter(UI_ZONES.PLAYER_HAND_1);
      if (position === "hand-1") return getCenter(UI_ZONES.PLAYER_HAND_2);
      if (position === "hand-2") return getCenter(UI_ZONES.PLAYER_HAND_3);
      if (position === "hand-3") return getCenter(UI_ZONES.PLAYER_HAND_4);

      // Active positions - slide left when player support visible, stack horizontally (right-ward)
      // active-0: -15, active-1: -5, active-2: +5 (each card shifts right by 10)
      const playerOffset = this.playerSupportVisible ? -this.SLIDE_DISTANCE : 0;
      if (position === "active-0") return getCenter(UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD, playerOffset - 12);
      if (position === "active-1") return getCenter(UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD, playerOffset - 12 + this.ACTIVE_STACK_OFFSET);
      if (position === "active-2") return getCenter(UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD, playerOffset - 12 + (this.ACTIVE_STACK_OFFSET * 2));

      // DP positions - slide left when player support visible
      if (position.startsWith("dp-")) return getCenter(UI_ZONES.PLAYER_ACTIVE_DP_PILE, playerOffset);
    }

    // Opponent positions (top area)
    if (owner === "opponent") {
      if (position === "deck") return getCenter(UI_ZONES.OPPONENT_DECK_PILE);
      if (position === "trash") return getCenter(UI_ZONES.OPPONENT_TRASH_PILE);
      if (position === "support") return getCenter(UI_ZONES.OPPONENT_SUPPORT_SLOT);

      // Hand positions (4 slots)
      if (position === "hand-0") return getCenter(UI_ZONES.OPPONENT_HAND_1);
      if (position === "hand-1") return getCenter(UI_ZONES.OPPONENT_HAND_2);
      if (position === "hand-2") return getCenter(UI_ZONES.OPPONENT_HAND_3);
      if (position === "hand-3") return getCenter(UI_ZONES.OPPONENT_HAND_4);

      // Active positions - slide right when opponent support visible, stack horizontally (left-ward)
      // active-0: +15, active-1: +5, active-2: -5 (each card shifts left by 10)
      const opponentOffset = this.opponentSupportVisible ? this.SLIDE_DISTANCE : 0;
      if (position === "active-0") return getCenter(UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD, opponentOffset);
      if (position === "active-1") return getCenter(UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD, opponentOffset - this.ACTIVE_STACK_OFFSET);
      if (position === "active-2") return getCenter(UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD, opponentOffset - (this.ACTIVE_STACK_OFFSET * 2));

      // DP positions - slide right when opponent support visible
      if (position.startsWith("dp-")) return getCenter(UI_ZONES.OPPONENT_ACTIVE_DP_PILE, opponentOffset);
    }

    // Default fallback
    return { x: 640, y: 360 };
  }

  /**
   * Render player cards based on their current positions
   */
  private renderPlayerCards(): void {
    console.log("🎨 [BattleBoard] Rendering player cards...");

    // Destroy existing player card objects
    this.playerCards.forEach((clientCard) => {
      if (clientCard.cardObject) {
        clientCard.cardObject.destroy();
        clientCard.cardObject = undefined;
      }
    });

    // Render player cards in REVERSE order (from end to beginning)
    // This makes the first card in array render last and appear on top
    for (let i = this.playerCards.length - 1; i >= 0; i--) {
      const clientCard = this.playerCards[i]!;
      const pos = this.getCardPosition(clientCard.position, clientCard.owner);

      // Determine display state based on position
      let displayState: "normal" | "stocked" | "pilled" = "normal";
      if (clientCard.position === "deck" || clientCard.position === "trash") {
        displayState = "pilled";
      } else if (clientCard.position.startsWith("dp-")) {
        displayState = "stocked";
      }

      // Determine face up state
      let faceUp = true;
      if (clientCard.position === "deck") {
        faceUp = false; // Deck cards are face down
      }

      // Create Card object
      const cardObject = new Card(this.scene, pos.x, pos.y, {
        cardData: clientCard.cardData,
        displayState,
        faceUp,
        listenToEventBus: false, // Production mode - no event bus
        unique_id: clientCard.unique_id, // Pass unique_id for CardInfo integration (handles duplicate cards)
        owner: clientCard.owner, // Pass owner for CardInfo integration
        cardPosition: clientCard.position, // Pass position for CardInfo integration
      });

      // Add to container
      this.add(cardObject);

      // Add to appropriate group for depth management
      const group = this.getCardGroup(clientCard.owner, clientCard.position);
      if (group) {
        group.add(cardObject);
      }

      // Store reference
      clientCard.cardObject = cardObject;

      // Add hover events for face-up cards to show CardInfo
      if (faceUp && this.cardInfo) {
        cardObject.setInteractive();
        console.log(`🔗 [BattleBoard] Adding hover events to card: ${clientCard.cardData.name} at ${clientCard.position}`);
        cardObject.on("pointerover", () => {
          console.log(`🖱️ [BattleBoard] Pointer over card: ${clientCard.cardData.name}`);
          this.showCardInfoForCard(clientCard);
        });
        cardObject.on("pointerout", () => {
          console.log(`🖱️ [BattleBoard] Pointer out from card`);
          this.hideCardInfo();
        });
      } else {
        console.log(`⏭️ [BattleBoard] Skipping hover events for card: ${clientCard.cardData.name} (faceUp=${faceUp}, cardInfo=${!!this.cardInfo})`);
      }
    }

    console.log(`✅ [BattleBoard] Rendered ${this.playerCards.length} player cards`);
  }

  /**
   * Render opponent cards based on their current positions
   */
  private renderOpponentCards(): void {
    console.log("🎨 [BattleBoard] Rendering opponent cards...");

    // Destroy existing opponent card objects
    this.opponentCards.forEach((clientCard) => {
      if (clientCard.cardObject) {
        clientCard.cardObject.destroy();
        clientCard.cardObject = undefined;
      }
    });

    // Render opponent cards in REVERSE order (from end to beginning)
    // This makes the first card in array render last and appear on top
    for (let i = this.opponentCards.length - 1; i >= 0; i--) {
      const clientCard = this.opponentCards[i]!;
      const pos = this.getCardPosition(clientCard.position, clientCard.owner);

      // Determine display state based on position
      let displayState: "normal" | "stocked" | "pilled" = "normal";
      if (clientCard.position === "deck" || clientCard.position === "trash") {
        displayState = "pilled";
      } else if (clientCard.position.startsWith("dp-")) {
        displayState = "stocked";
      }

      // Determine face up state
      let faceUp = false; // Opponent cards are usually face down
      if (clientCard.position === "trash") {
        faceUp = true; // Trash cards are face up
      }

      // Create Card object
      const cardObject = new Card(this.scene, pos.x, pos.y, {
        cardData: clientCard.cardData,
        displayState,
        faceUp,
        listenToEventBus: false, // Production mode - no event bus
        unique_id: clientCard.unique_id, // Pass unique_id for CardInfo integration (handles duplicate cards)
        owner: clientCard.owner, // Pass owner for CardInfo integration
        cardPosition: clientCard.position, // Pass position for CardInfo integration
      });

      // Add to container
      this.add(cardObject);

      // Add to appropriate group for depth management
      const group = this.getCardGroup(clientCard.owner, clientCard.position);
      if (group) {
        group.add(cardObject);
      }

      // Store reference
      clientCard.cardObject = cardObject;

      // Add hover events for face-up cards to show CardInfo
      if (faceUp && this.cardInfo) {
        cardObject.setInteractive();
        console.log(`🔗 [BattleBoard] Adding hover events to card: ${clientCard.cardData.name} at ${clientCard.position}`);
        cardObject.on("pointerover", () => {
          console.log(`🖱️ [BattleBoard] Pointer over card: ${clientCard.cardData.name}`);
          this.showCardInfoForCard(clientCard);
        });
        cardObject.on("pointerout", () => {
          console.log(`🖱️ [BattleBoard] Pointer out from card`);
          this.hideCardInfo();
        });
      } else {
        console.log(`⏭️ [BattleBoard] Skipping hover events for card: ${clientCard.cardData.name} (faceUp=${faceUp}, cardInfo=${!!this.cardInfo})`);
      }
    }

    console.log(`✅ [BattleBoard] Rendered ${this.opponentCards.length} opponent cards`);
  }

  /**
   * Draw a card from deck to hand
   * Finds first empty hand slot, moves top deck card to that position, and animates
   * @param owner - "player" or "opponent"
   */
  private drawCardToHand(owner: "player" | "opponent"): void {
    console.log(`🎯 [BattleBoard] Drawing card for ${owner}...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Get all cards in deck position (sorted by original deck order)
    const deckCards = cards.filter((c) => c.position === "deck");

    if (deckCards.length === 0) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot draw`);
      return;
    }

    // Find first empty hand slot (hand-0, hand-1, hand-2, hand-3)
    const handPositions: CardPosition[] = ["hand-0", "hand-1", "hand-2", "hand-3"];
    const emptyHandSlot = handPositions.find((pos) => {
      return !cards.some((c) => c.position === pos);
    });

    if (!emptyHandSlot) {
      console.log(`[BattleBoard] ${owner} hand is full, cannot draw`);
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = cards.find((c) => c.position === emptyHandSlot);
    if (targetHandCard) {
      console.log(`[BattleBoard] ${owner} ${emptyHandSlot} is already occupied, cannot draw`);
      return;
    }

    // Get top deck card (FIRST card in deck array - visually on top since first rendered last = top)
    const topCard = deckCards[0];

    if (!topCard) {
      console.log(`[BattleBoard] ${owner} deck has no cards`);
      return;
    }

    if (!topCard.cardObject) {
      console.log(`[BattleBoard] ${owner} top deck card has no visual object`);
      return;
    }

    const cardObj = topCard.cardObject;
    console.log(`[BattleBoard] ${owner} draws ${topCard.cardData.name} to ${emptyHandSlot}`);

    // Remove card from deck group
    const deckGroup = owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // --- DEBUG LOGS START ---
    console.log(`[DEBUG] --- Drawing Card ---`);
    console.log(`[DEBUG] Card to draw: ${topCard.cardData.name} (${topCard.cardData.number})`);
    console.log(`[DEBUG] Target hand slot: ${emptyHandSlot}`);
    console.log(`[DEBUG] Card's initial depth: ${cardObj.depth}`);
    const handCards = cards.filter(c => c.position.startsWith('hand-'));
    if (handCards.length > 0) {
        console.log(`[DEBUG] Cards currently in hand:`);
        handCards.forEach(handCard => {
            if (handCard.cardObject) {
                const handCardIndexInDisplayList = this.list.indexOf(handCard.cardObject);
                console.log(`[DEBUG]   - ${handCard.cardData.name} in ${handCard.position}: depth=${handCard.cardObject.depth}, displayListIndex=${handCardIndexInDisplayList}`);
            }
        });
    }
    // --- DEBUG LOGS END ---

    // Get hand slot index
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey = owner === "player"
      ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
      : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);

    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update card position IMMEDIATELY (before animation)
    // This makes deck count decrease right away
    topCard.position = emptyHandSlot;

    // Update store and visual counts immediately
    const store = useBattleBoardStore.getState();
    const isPlayer = owner === "player";
    if (isPlayer) {
      store.setPlayerDeckCount(this.playerDeckCount);
      store.setPlayerHand(handSlotIndex, topCard.cardData.number);
    } else {
      store.setOpponentDeckCount(this.opponentDeckCount);
      store.setOpponentHand(handSlotIndex, topCard.cardData.number);
    }
    this.updateDeckCountText();

    // Animation sequence

    // Step 1: Flip the card (300ms) - flip for both player and opponent
    cardObj.flip();

    // Step 2: Change to normal state after flip (at 300ms)
    this.scene.time.delayedCall(300, () => {
      cardObj.setDisplayState("normal", false);
    });

    // Step 3: Move to hand position after state change
    this.scene.time.delayedCall(350, () => {
      // Bring the card to the top of the display list to ensure it renders above other cards.
      this.bringToTop(cardObj);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to hand group
          const handGroup = owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
          if (handGroup) {
            handGroup.add(cardObj);
          }

          // Animation complete
          const currentDeckCount = isPlayer ? this.playerDeckCount : this.opponentDeckCount;
          console.log(`✅ [BattleBoard] Card moved to ${emptyHandSlot}, deck now has ${currentDeckCount} cards`);
        },
      });
    });
  }

  /**
   * Draw a card from deck to specific hand position
   * Moves top deck card to specified hand slot with animation
   * @param owner - "player" or "opponent"
   * @param target - Target hand position (hand-0, hand-1, hand-2, hand-3)
   */
  private drawCardToHandTarget(owner: "player" | "opponent", target: CardPosition): void {
    console.log(`🎯 [BattleBoard] Drawing card for ${owner} to ${target}...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Get all cards in deck position
    const deckCards = cards.filter((c) => c.position === "deck");

    if (deckCards.length === 0) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot draw`);
      return;
    }

    // Check if target hand slot is empty
    const targetHandCard = cards.find((c) => c.position === target);
    if (targetHandCard) {
      console.log(`[BattleBoard] ${owner} ${target} is already occupied, cannot draw`);
      return;
    }

    // Get top deck card (FIRST card in deck array - visually on top)
    const topCard = deckCards[0];

    if (!topCard) {
      console.log(`[BattleBoard] ${owner} deck has no cards`);
      return;
    }

    if (!topCard.cardObject) {
      console.log(`[BattleBoard] ${owner} top deck card has no visual object`);
      return;
    }

    const cardObj = topCard.cardObject;
    console.log(`[BattleBoard] ${owner} draws ${topCard.cardData.name} to ${target}`);

    // Remove card from deck group
    const deckGroup = owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // Get hand slot index
    const handSlotIndex = parseInt(target.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey = owner === "player"
      ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
      : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);

    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update card position IMMEDIATELY (before animation)
    topCard.position = target;

    // Update store and visual counts immediately
    const store = useBattleBoardStore.getState();
    const isPlayer = owner === "player";
    if (isPlayer) {
      store.setPlayerDeckCount(this.playerDeckCount);
      store.setPlayerHand(handSlotIndex, topCard.cardData.number);
    } else {
      store.setOpponentDeckCount(this.opponentDeckCount);
      store.setOpponentHand(handSlotIndex, topCard.cardData.number);
    }
    this.updateDeckCountText();

    // Animation sequence

    // Step 1: Flip the card (300ms)
    cardObj.flip();

    // Step 2: Change to normal state after flip (at 300ms)
    this.scene.time.delayedCall(300, () => {
      cardObj.setDisplayState("normal", false);
    });

    // Step 3: Move to hand position after state change
    this.scene.time.delayedCall(350, () => {
      // Bring the card to the top of the display list
      this.bringToTop(cardObj);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to hand group
          const handGroup = owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
          if (handGroup) {
            handGroup.add(cardObj);
          }

          // Animation complete
          const currentDeckCount = isPlayer ? this.playerDeckCount : this.opponentDeckCount;
          console.log(`✅ [BattleBoard] Card moved to ${target}, deck now has ${currentDeckCount} cards`);
        },
      });
    });
  }

  /**
   * Trash a card from a specific source position
   * Moves card to trash pile with animation
   * @param owner - "player" or "opponent"
   * @param source - Source position to trash from (e.g., "hand-0", "deck", "active-0")
   */
  private trashCard(owner: "player" | "opponent", source: CardPosition): void {
    console.log(`🗑️ [BattleBoard] Trashing ${owner} card from ${source}...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card at source position
    const card = cards.find((c) => c.position === source);

    if (!card) {
      console.log(`[BattleBoard] No card at ${owner} ${source}, ignoring`);
      return;
    }

    if (!card.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} ${source} has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Trashing ${card.cardData.name} from ${source}`);

    const cardObj = card.cardObject;
    const oldPosition = card.position;

    // Get trash pile zone position
    const trashZoneKey = owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Flip to face up if needed (trash cards are face up)
    const needsFlip = !cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move to trash
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      cardObj.setDisplayState("pilled", false);

      // Set a high depth for the animation to ensure it's on top.
      cardObj.setDepth(1000);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Update card position
          card.position = "trash";
          cardObj.setDepth(50);

          // Update store
          const store = useBattleBoardStore.getState();

          // Update deck/trash counts
          if (owner === "player") {
            store.setPlayerDeckCount(this.playerDeckCount);
            store.setPlayerTrashCount(this.playerTrashCount);

            // If from hand, clear that hand slot
            if (oldPosition.startsWith("hand-")) {
              const handIndex = parseInt(oldPosition.split("-")[1]!);
              store.setPlayerHand(handIndex, null);
            }
          } else {
            store.setOpponentDeckCount(this.opponentDeckCount);
            store.setOpponentTrashCount(this.opponentTrashCount);

            // If from hand, clear that hand slot
            if (oldPosition.startsWith("hand-")) {
              const handIndex = parseInt(oldPosition.split("-")[1]!);
              store.setOpponentHand(handIndex, null);
            }
          }

          // Update visual count text
          this.updateDeckCountText();

          console.log(`✅ [BattleBoard] Card trashed from ${oldPosition} to trash`);
        },
      });
    });
  }

  /**
   * Move a card from a specific source position to DP pile
   * Moves card to DP pile with animation
   * @param owner - "player" or "opponent"
   * @param source - Source position to move from (e.g., "hand-0", "hand-1", etc.)
   */
  private moveToDPCard(owner: "player" | "opponent", source: CardPosition): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} card from ${source} to DP...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card at source position
    const card = cards.find((c) => c.position === source);

    if (!card) {
      console.log(`[BattleBoard] No card at ${owner} ${source}, ignoring`);
      return;
    }

    if (!card.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} ${source} has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${card.cardData.name} from ${source} to DP`);

    const cardObj = card.cardObject;

    // Count current DP cards and assign next sequential slot (dp-0 through dp-7, max 8 cards)
    // This pushes to end of array, so last card renders on top
    const currentDPCards = cards.filter((c) => c.position.startsWith("dp-"));
    const dpCount = currentDPCards.length;

    if (dpCount >= 8) {
      console.log(`[BattleBoard] ${owner} DP pile is full (8 cards max), cannot move`);
      return;
    }

    const nextDPSlot = `dp-${dpCount}` as CardPosition;

    // Get DP pile position using getCardPosition (includes support visibility offset)
    const targetPos = this.getCardPosition(nextDPSlot, owner);
    const targetX = targetPos.x;
    const targetY = targetPos.y;

    // Change to stocked state (no flip needed, DP cards stay in current face state)
    cardObj.setDisplayState("stocked", false);

    // Set depth for animation
    cardObj.setDepth(1000);
    this.bringToTop(cardObj); // ADDED THIS LINE

    // Update card position IMMEDIATELY (before animation)
    const oldPosition = card.position;
    card.position = nextDPSlot;

    // Update store immediately
    const store = useBattleBoardStore.getState();

    // Update counts
    if (owner === "player") {
      store.setPlayerDPCount(this.playerDPCount);

      // If from hand, clear that hand slot
      if (oldPosition.startsWith("hand-")) {
        const handIndex = parseInt(oldPosition.startsWith("hand-") ? oldPosition.split("-")[1]! : "");
        store.setPlayerHand(handIndex, null);
      }
    } else {
      store.setOpponentDPCount(this.opponentDPCount);

      // If from hand, clear that hand slot
      if (oldPosition.startsWith("hand-")) {
        const handIndex = parseInt(oldPosition.startsWith("hand-") ? oldPosition.split("-")[1]! : "");
        store.setOpponentHand(handIndex, null);
      }
    }

    // Update visual count text immediately
    this.updateDeckCountText();

    // Update DP display (total DP and indicators) - START ANIMATION NOW
    this.updateDPDisplay();

    // Move to DP pile
    this.scene.tweens.add({
      targets: cardObj,
      x: targetX,
      y: targetY,
      duration: 400,
      ease: "Power2",
      onComplete: () => {
        // Refresh all DP card depths to ensure correct stacking order
        this.refreshDPCardDepths(owner);

        console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to ${nextDPSlot}`);
      },
    });
  }

  /**
   * Move the top card from DP pile to trash
   * Moves card to trash pile with animation, counts down DP, counts up trash, turns off indicator
   * @param owner - "player" or "opponent"
   */
  private moveDPToTrash(owner: "player" | "opponent"): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} DP card to trash...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find the top card in DP pile (highest index: dp-7, dp-6, ..., dp-0)
    let topDPCard: ClientCard | null = null;
    for (let i = 7; i >= 0; i--) {
      const dpPos = `dp-${i}` as CardPosition;
      const card = cards.find((c) => c.position === dpPos);
      if (card) {
        topDPCard = card;
        break;
      }
    }

    if (!topDPCard) {
      console.log(`[BattleBoard] ${owner} DP pile is empty, cannot move`);
      return;
    }

    if (!topDPCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} DP has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${topDPCard.cardData.name} from DP to trash`);

    const cardObj = topDPCard.cardObject;
    const oldPosition = topDPCard.position;

    // Remove card from DP group
    const dpGroup = owner === "player" ? this.playerDPGroup : this.opponentDPGroup;
    if (dpGroup) {
      dpGroup.remove(cardObj);
    }

    // Get trash pile zone position
    const trashZoneKey = owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position IMMEDIATELY
    topDPCard.position = "trash";

    // Update store and visual counts immediately - START ANIMATION NOW
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerDPCount(this.playerDPCount);
      store.setPlayerTrashCount(this.playerTrashCount);
    } else {
      store.setOpponentDPCount(this.opponentDPCount);
      store.setOpponentTrashCount(this.opponentTrashCount);
    }

    // Update visual counts and DP display immediately - START ANIMATION NOW
    this.updateDeckCountText();
    this.updateDPDisplay();

    // Flip to face up if needed (trash cards are face up)
    const needsFlip = !cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move to trash
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      cardObj.setDisplayState("pilled", false);

      // Bring card to top during animation
      this.bringToTop(cardObj);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to trash group
          const trashGroup = owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
          if (trashGroup) {
            trashGroup.add(cardObj);
          }

          // Refresh remaining DP card depths to ensure correct stacking order
          this.refreshDPCardDepths(owner);

          console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
        },
      });
    });
  }

  /**
   * Move the top card from trash to deck
   * Moves card to deck pile with animation, counts down trash, counts up deck
   * @param owner - "player" or "opponent"
   */
  private moveTrashToDeck(owner: "player" | "opponent"): void {
    console.log(`📦 [BattleBoard] Moving ${owner} trash card to deck...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find FIRST card in trash position (visually on top, since first rendered last = top)
    const trashCards = cards.filter((c) => c.position === "trash");
    const trashCard = trashCards[0];

    if (!trashCard) {
      console.log(`[BattleBoard] ${owner} trash is empty, cannot move`);
      return;
    }

    if (!trashCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} trash has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${trashCard.cardData.name} from trash to deck`);

    const cardObj = trashCard.cardObject;
    const oldPosition = trashCard.position;

    // Get deck pile zone position
    const deckZoneKey = owner === "player" ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    const deckZone = UI_ZONES[deckZoneKey];
    const targetX = deckZone.x + deckZone.width / 2;
    const targetY = deckZone.y + deckZone.height / 2;

    // Update position immediately
    trashCard.position = "deck";

    // Update store and visual counts immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerTrashCount(this.playerTrashCount);
      store.setPlayerDeckCount(this.playerDeckCount);
    } else {
      store.setOpponentTrashCount(this.opponentTrashCount);
      store.setOpponentDeckCount(this.opponentDeckCount);
    }
    this.updateDeckCountText();

    // Flip to face down if needed (deck cards are face down)
    const needsFlip = cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move to deck
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      cardObj.setDisplayState("pilled", false);

      // Set a high depth for the animation to ensure it's on top.
      cardObj.setDepth(200);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Animation complete - set normal depth
          cardObj.setDepth(50);

          console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to deck`);
        },
      });
    });
  }

  /**
   * Move the top card from deck to trash
   * Moves card to trash pile with animation, counts down deck, counts up trash
   * @param owner - "player" or "opponent"
   */
  private moveDeckToTrash(owner: "player" | "opponent"): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} deck card to trash...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find FIRST card in deck position (visually on top, since first rendered last = top)
    const deckCards = cards.filter((c) => c.position === "deck");
    const deckCard = deckCards[0];

    if (!deckCard) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot move`);
      return;
    }

    if (!deckCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} deck has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${deckCard.cardData.name} from deck to trash`);

    const cardObj = deckCard.cardObject;
    const oldPosition = deckCard.position;

    // Remove card from deck group
    const deckGroup = owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // Get trash pile zone position
    const trashZoneKey = owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    deckCard.position = "trash";

    // Update store and visual counts immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerDeckCount(this.playerDeckCount);
      store.setPlayerTrashCount(this.playerTrashCount);
    } else {
      store.setOpponentDeckCount(this.opponentDeckCount);
      store.setOpponentTrashCount(this.opponentTrashCount);
    }
    this.updateDeckCountText();

    // Flip to face up if needed (trash cards are face up)
    const needsFlip = !cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move to trash
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      // Ensure card is in pilled state (even if already was, need to reapply after flip)
      cardObj.setDisplayState("pilled", false);

      // Bring card to top during animation
      this.bringToTop(cardObj);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to trash group
          const trashGroup = owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
          if (trashGroup) {
            trashGroup.add(cardObj);
          }

          console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
        },
      });
    });
  }

  /**
   * Move the top DP card to hand (cycle on click)
   * Finds first empty hand slot and moves the top DP card there
   * @param owner - "player" or "opponent"
   */
  private moveDPToHand(owner: "player" | "opponent"): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} DP card to hand...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find the top card in DP pile (highest index: dp-7, dp-6, ..., dp-0)
    let topDPCard: ClientCard | null = null;
    for (let i = 7; i >= 0; i--) {
      const dpPos = `dp-${i}` as CardPosition;
      const card = cards.find((c) => c.position === dpPos);
      if (card) {
        topDPCard = card;
        break;
      }
    }

    if (!topDPCard) {
      console.log(`[BattleBoard] ${owner} DP pile is empty, cannot move`);
      return;
    }

    // Find first empty hand slot
    let emptyHandSlot: CardPosition | null = null;
    for (let i = 0; i < 7; i++) {
      const handPos = `hand-${i}` as CardPosition;
      if (!cards.some((c) => c.position === handPos)) {
        emptyHandSlot = handPos;
        break;
      }
    }

    if (!emptyHandSlot) {
      console.log(`[BattleBoard] ${owner} hand is full, cannot move`);
      return;
    }

    if (!topDPCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} DP has no visual object`);
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = cards.find((c) => c.position === emptyHandSlot);
    if (targetHandCard) {
      console.log(`[BattleBoard] ${owner} ${emptyHandSlot} is already occupied, cannot move`);
      return;
    }

    console.log(`[BattleBoard] Moving ${topDPCard.cardData.name} from DP to ${emptyHandSlot}`);

    const cardObj = topDPCard.cardObject;
    const oldPosition = topDPCard.position;
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Remove card from DP group
    const dpGroup = owner === "player" ? this.playerDPGroup : this.opponentDPGroup;
    if (dpGroup) {
      dpGroup.remove(cardObj);
    }

    // Get target hand zone position
    const handZoneKey = owner === "player"
      ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
      : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update position immediately
    topDPCard.position = emptyHandSlot;

    // Update store immediately
    const store = useBattleBoardStore.getState();
    const isPlayer = owner === "player";
    if (isPlayer) {
      store.setPlayerDPCount(this.playerDPCount);
      store.setPlayerHand(handSlotIndex, topDPCard.cardData.number);
    } else {
      store.setOpponentDPCount(this.opponentDPCount);
      store.setOpponentHand(handSlotIndex, topDPCard.cardData.number);
    }

    // Update visual displays
    this.updateDeckCountText();
    this.updateDPDisplay();

    // Change to normal state
    cardObj.setDisplayState("normal", false);

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Move to hand position
    this.scene.tweens.add({
      targets: cardObj,
      x: targetX,
      y: targetY,
      duration: 400,
      ease: "Power2",
      onComplete: () => {
        // Add card to hand group
        const handGroup = owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
        if (handGroup) {
          handGroup.add(cardObj);
        }

        // Refresh remaining DP card depths
        this.refreshDPCardDepths(owner);

        console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to ${emptyHandSlot}`);
      },
    });
  }

  /**
   * Move a card from hand to support position
   * Only works if support is visible for that owner
   * @param owner - "player" or "opponent"
   * @param source - Hand position (e.g., "hand-0")
   */
  private moveHandToSupport(owner: "player" | "opponent", source: CardPosition): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} card from ${source} to support...`);

    // Check if support is visible
    const supportVisible = owner === "player" ? this.playerSupportVisible : this.opponentSupportVisible;
    if (!supportVisible) {
      console.log(`[BattleBoard] ${owner} support is not visible, cannot move`);
      return;
    }

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card at source position
    const card = cards.find((c) => c.position === source);

    if (!card) {
      console.log(`[BattleBoard] No card at ${owner} ${source}, ignoring`);
      return;
    }

    if (!card.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} ${source} has no visual object`);
      return;
    }

    // Check if support slot is already occupied
    const supportCard = cards.find((c) => c.position === "support");
    if (supportCard) {
      console.log(`[BattleBoard] ${owner} support slot is already occupied, cannot move`);
      return;
    }

    console.log(`[BattleBoard] Moving ${card.cardData.name} from ${source} to support`);

    const cardObj = card.cardObject;
    const oldPosition = card.position;
    const handSlotIndex = parseInt(source.split("-")[1]!);

    // Remove card from hand group
    const handGroup = owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
    if (handGroup) {
      handGroup.remove(cardObj);
    }

    // Get support zone position
    const supportZoneKey = owner === "player" ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    const supportZone = UI_ZONES[supportZoneKey];
    const targetX = supportZone.x + supportZone.width / 2;
    const targetY = supportZone.y + supportZone.height / 2;

    // Update position immediately
    card.position = "support";

    // Update store immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerHand(handSlotIndex, null);
    } else {
      store.setOpponentHand(handSlotIndex, null);
    }

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Move to support position
    this.scene.tweens.add({
      targets: cardObj,
      x: targetX,
      y: targetY,
      duration: 400,
      ease: "Power2",
      onComplete: () => {
        console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to support`);
      },
    });
  }

  /**
   * Move the top deck card to support position
   * Only works if support is visible for that owner
   * @param owner - "player" or "opponent"
   */
  private moveDeckToSupport(owner: "player" | "opponent"): void {
    console.log(`📦 [BattleBoard] Moving ${owner} deck card to support...`);

    // Check if support is visible
    const supportVisible = owner === "player" ? this.playerSupportVisible : this.opponentSupportVisible;
    if (!supportVisible) {
      console.log(`[BattleBoard] ${owner} support is not visible, cannot move`);
      return;
    }

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find FIRST card in deck position (visually on top)
    const deckCards = cards.filter((c) => c.position === "deck");
    const deckCard = deckCards[0];

    if (!deckCard) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot move`);
      return;
    }

    if (!deckCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} deck has no visual object`);
      return;
    }

    // Check if support slot is already occupied
    const supportCard = cards.find((c) => c.position === "support");
    if (supportCard) {
      console.log(`[BattleBoard] ${owner} support slot is already occupied, cannot move`);
      return;
    }

    console.log(`[BattleBoard] Moving ${deckCard.cardData.name} from deck to support`);

    const cardObj = deckCard.cardObject;
    const oldPosition = deckCard.position;

    // Remove card from deck group
    const deckGroup = owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // Get support zone position
    const supportZoneKey = owner === "player" ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    const supportZone = UI_ZONES[supportZoneKey];
    const targetX = supportZone.x + supportZone.width / 2;
    const targetY = supportZone.y + supportZone.height / 2;

    // Update position immediately
    deckCard.position = "support";

    // Update store immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerDeckCount(this.playerDeckCount);
    } else {
      store.setOpponentDeckCount(this.opponentDeckCount);
    }
    this.updateDeckCountText();

    // Change to normal state and move to support (no flip)
    cardObj.setDisplayState("normal", false);

    // Bring card to top during animation
    this.bringToTop(cardObj);

    this.scene.tweens.add({
      targets: cardObj,
      x: targetX,
      y: targetY,
      duration: 400,
      ease: "Power2",
      onComplete: () => {
        console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to support`);
      },
    });
  }

  /**
   * Move the support card to trash
   * @param owner - "player" or "opponent"
   */
  private moveSupportToTrash(owner: "player" | "opponent"): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} support card to trash...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card in support position
    const supportCard = cards.find((c) => c.position === "support");

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot move`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} support has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${supportCard.cardData.name} from support to trash`);

    const cardObj = supportCard.cardObject;
    const oldPosition = supportCard.position;

    // Get trash pile zone position
    const trashZoneKey = owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    supportCard.position = "trash";

    // Update store immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerTrashCount(this.playerTrashCount);
    } else {
      store.setOpponentTrashCount(this.opponentTrashCount);
    }
    this.updateDeckCountText();

    // Flip to face up if currently face down
    const needsFlip = !cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move after flip completes
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      cardObj.setDisplayState("pilled", false);

      // Bring card to top during animation
      this.bringToTop(cardObj);

      // Move to trash position
      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to trash group
          const trashGroup = owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
          if (trashGroup) {
            trashGroup.add(cardObj);
          }

          console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
        },
      });
    });
  }

  /**
   * Move the support card to hand (cycle on click)
   * Finds first empty hand slot and moves the support card there
   * @param owner - "player" or "opponent"
   */
  private moveSupportToHand(owner: "player" | "opponent"): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} support card to hand...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card in support position
    const supportCard = cards.find((c) => c.position === "support");

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot move`);
      return;
    }

    // Find first empty hand slot
    let emptyHandSlot: CardPosition | null = null;
    for (let i = 0; i < 7; i++) {
      const handPos = `hand-${i}` as CardPosition;
      if (!cards.some((c) => c.position === handPos)) {
        emptyHandSlot = handPos;
        break;
      }
    }

    if (!emptyHandSlot) {
      console.log(`[BattleBoard] ${owner} hand is full, cannot move`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} support has no visual object`);
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = cards.find((c) => c.position === emptyHandSlot);
    if (targetHandCard) {
      console.log(`[BattleBoard] ${owner} ${emptyHandSlot} is already occupied, cannot move`);
      return;
    }

    console.log(`[BattleBoard] Moving ${supportCard.cardData.name} from support to ${emptyHandSlot}`);

    const cardObj = supportCard.cardObject;
    const oldPosition = supportCard.position;
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey = owner === "player"
      ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
      : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update position immediately
    supportCard.position = emptyHandSlot;

    // Update store immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerHand(handSlotIndex, supportCard.cardData.number);
    } else {
      store.setOpponentHand(handSlotIndex, supportCard.cardData.number);
    }

    // Change to normal state
    cardObj.setDisplayState("normal", false);

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Move to hand position
    this.scene.tweens.add({
      targets: cardObj,
      x: targetX,
      y: targetY,
      duration: 400,
      ease: "Power2",
      onComplete: () => {
        // Add card to hand group
        const handGroup = owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
        if (handGroup) {
          handGroup.add(cardObj);
        }

        console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to ${emptyHandSlot}`);
      },
    });
  }

  /**
   * Move the support card to deck
   * @param owner - "player" or "opponent"
   */
  private moveSupportToDeck(owner: "player" | "opponent"): void {
    console.log(`📦 [BattleBoard] Moving ${owner} support card to deck...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card in support position
    const supportCard = cards.find((c) => c.position === "support");

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot move`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} support has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${supportCard.cardData.name} from support to deck`);

    const cardObj = supportCard.cardObject;
    const oldPosition = supportCard.position;

    // Get deck pile zone position
    const deckZoneKey = owner === "player" ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    const deckZone = UI_ZONES[deckZoneKey];
    const targetX = deckZone.x + deckZone.width / 2;
    const targetY = deckZone.y + deckZone.height / 2;

    // Update position immediately
    supportCard.position = "deck";

    // Update store immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerDeckCount(this.playerDeckCount);
    } else {
      store.setOpponentDeckCount(this.opponentDeckCount);
    }
    this.updateDeckCountText();

    // Flip to face down if needed
    const needsFlip = cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move to deck
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      cardObj.setDisplayState("pilled", false);

      // Bring card to top during animation
      this.bringToTop(cardObj);

      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to deck group
          const deckGroup = owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
          if (deckGroup) {
            deckGroup.add(cardObj);
          }

          console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to deck`);
        },
      });
    });
  }

  /**
   * Move a card from hand to active slot
   * Active slots can hold up to 3 cards (active-0, active-1, active-2)
   * Cards stack horizontally with visual offset
   * @param owner - "player" or "opponent"
   * @param source - Source hand position (hand-0 through hand-3)
   */
  private moveHandToActive(owner: "player" | "opponent", source: CardPosition): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} hand card to active...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card at source hand position
    const handCard = cards.find((c) => c.position === source);

    if (!handCard) {
      console.log(`[BattleBoard] ${owner} ${source} is empty, cannot move`);
      return;
    }

    if (!handCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} ${source} has no visual object`);
      return;
    }

    // Find first available active slot (active-0, active-1, active-2)
    const activePositions: CardPosition[] = ["active-0", "active-1", "active-2"];
    const emptyActiveSlot = activePositions.find((pos) => {
      return !cards.some((c) => c.position === pos);
    });

    if (!emptyActiveSlot) {
      console.log(`[BattleBoard] ${owner} active slots are full (3/3), cannot move`);
      return;
    }

    console.log(`[BattleBoard] Moving ${handCard.cardData.name} from ${source} to ${emptyActiveSlot}`);

    const cardObj = handCard.cardObject;
    const oldPosition = handCard.position;

    // Remove card from hand group
    const handGroup = owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
    if (handGroup) {
      handGroup.remove(cardObj);
    }

    // Get active zone position
    const newPos = this.getCardPosition(emptyActiveSlot, owner);

    // Update position immediately
    handCard.position = emptyActiveSlot;

    // Update store immediately
    const store = useBattleBoardStore.getState();
    const handSlotIndex = parseInt(source.split("-")[1]!);
    if (owner === "player") {
      store.setPlayerHand(handSlotIndex, null);
    } else {
      store.setOpponentHand(handSlotIndex, null);
    }

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Card stays in normal state (already normal from hand)
    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Move to active position
    this.scene.tweens.add({
      targets: cardObj,
      x: newPos.x,
      y: newPos.y,
      duration: 400,
      ease: "Power2",
      onComplete: () => {
        // Add card to active group
        const activeGroup = owner === "player" ? this.playerActiveGroup : this.opponentActiveGroup;
        if (activeGroup) {
          activeGroup.add(cardObj);
        }

        console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to ${emptyActiveSlot}`);
      },
    });
  }

  /**
   * Move the top active card to trash
   * Removes cards from top of stack (active-2, then active-1, then active-0)
   * Flips to face up if face down before moving to trash
   * @param owner - "player" or "opponent"
   */
  private moveActiveToTrash(owner: "player" | "opponent"): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} active card to trash...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = cards.find((c) => c.position === pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    if (!topActiveCard) {
      console.log(`[BattleBoard] ${owner} active slots are empty, cannot move`);
      return;
    }

    if (!topActiveCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} ${topActiveCard.position} has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Moving ${topActiveCard.cardData.name} from ${topActiveCard.position} to trash`);

    const cardObj = topActiveCard.cardObject;
    const oldPosition = topActiveCard.position;

    // Remove card from active group
    const activeGroup = owner === "player" ? this.playerActiveGroup : this.opponentActiveGroup;
    if (activeGroup) {
      activeGroup.remove(cardObj);
    }

    // Get trash pile zone position
    const trashZoneKey = owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    topActiveCard.position = "trash";

    // Update store immediately
    const store = useBattleBoardStore.getState();
    if (owner === "player") {
      store.setPlayerTrashCount(this.playerTrashCount);
    } else {
      store.setOpponentTrashCount(this.opponentTrashCount);
    }
    this.updateDeckCountText();

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Flip to face up if currently face down
    const needsFlip = !cardObj.isFaceUpState();
    if (needsFlip) {
      cardObj.flip();
    }

    // Change to pilled state and move after flip completes
    this.scene.time.delayedCall(needsFlip ? 300 : 0, () => {
      cardObj.setDisplayState("pilled", false);

      // Bring card to top during animation
      this.bringToTop(cardObj);

      // Move to trash position
      this.scene.tweens.add({
        targets: cardObj,
        x: targetX,
        y: targetY,
        duration: 400,
        ease: "Power2",
        onComplete: () => {
          // Add card to trash group
          const trashGroup = owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
          if (trashGroup) {
            trashGroup.add(cardObj);
          }

          console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
        },
      });
    });
  }

  /**
   * Flip the support card (toggle between face up and face down)
   * Only works if there is a card in the support slot
   * @param owner - "player" or "opponent"
   */
  private flipSupport(owner: "player" | "opponent"): void {
    console.log(`🔄 [BattleBoard] Flipping ${owner} support card...`);

    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find card in support position
    const supportCard = cards.find((c) => c.position === "support");

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot flip`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} support has no visual object`);
      return;
    }

    console.log(`[BattleBoard] Flipping ${supportCard.cardData.name} in support slot`);

    const cardObj = supportCard.cardObject;

    // Flip the card
    cardObj.flip();

    console.log(`✅ [BattleBoard] Support card flipped`);
  }

  /**
   * Create board background with layered rendering (5 layers)
   */
  private createBackground(): void {
    // Check if all 5 board layers are loaded
    const layersExist = [
      "board-layer-0",
      "board-layer-1",
      "board-layer-2",
      "board-layer-3",
      "board-layer-4",
    ].every((key) => this.scene.textures.exists(key));

    if (layersExist) {
      // Layer 0: Base background (always visible)
      this.layer0 = this.scene.add.image(0, 0, "board-layer-0");
      this.layer0.setOrigin(0, 0);
      this.layer0.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer0.setDepth(0);
      this.add(this.layer0);
      console.log("📦 [BattleBoard] Layer 0 (Base) loaded");

      // Layer 1: Mask for P1 area (visible in normal state)
      this.layer1 = this.scene.add.image(0, 0, "board-layer-1");
      this.layer1.setOrigin(0, 0);
      this.layer1.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer1.setDepth(1);
      this.layer1.setAlpha(1); // Start visible (supports collapsed)
      this.add(this.layer1);
      console.log("📦 [BattleBoard] Layer 1 (Mask P1) loaded");

      // Layer 2: Mask for P2 area (visible in normal state)
      this.layer2 = this.scene.add.image(0, 0, "board-layer-2");
      this.layer2.setOrigin(0, 0);
      this.layer2.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer2.setDepth(2);
      this.layer2.setAlpha(1); // Start visible (supports collapsed)
      this.add(this.layer2);
      console.log("📦 [BattleBoard] Layer 2 (Mask P2) loaded");

      // Layer 3: P1 active area (centered in normal state)
      this.layer3 = this.scene.add.image(0, 0, "board-layer-3");
      this.layer3.setOrigin(0, 0);
      this.layer3.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer3.setDepth(3);
      this.add(this.layer3);
      console.log("📦 [BattleBoard] Layer 3 (P1 Active) loaded");

      // Layer 4: P2 active area (centered in normal state)
      this.layer4 = this.scene.add.image(0, 0, "board-layer-4");
      this.layer4.setOrigin(0, 0);
      this.layer4.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer4.setDepth(4);
      this.add(this.layer4);
      console.log("📦 [BattleBoard] Layer 4 (P2 Active) loaded");

      console.log(
        "✨ [BattleBoard] All 5 layers rendered in normal state (supports collapsed, ready for zone plotting)"
      );
    } else {
      // Fallback: Draw gradient background
      this.boardGraphics = this.scene.add.graphics();
      this.boardGraphics.fillGradientStyle(
        0x1a1a2e,
        0x1a1a2e,
        0x16213e,
        0x16213e,
        1
      );
      this.boardGraphics.fillRect(0, 0, this.boardWidth, this.boardHeight);
      this.add(this.boardGraphics);
      console.log(
        "⚠️ [BattleBoard] Board layers not found, using gradient fallback"
      );
    }
  }

  /**
   * Render zone visualizations for debugging
   * Draws semi-transparent colored boxes for each defined UI zone
   * Support zones are only shown when support is revealed
   */
  private renderZones(): void {
    // Skip if debug zones are disabled in config
    if (!SHOW_DEBUG_BATTLE_BOARD_ZONES) {
      return;
    }

    // Clear and destroy old zone graphics and labels
    if (this.zoneGraphics) {
      this.zoneGraphics.clear();
      this.zoneGraphics.destroy();
    }

    // Destroy old labels
    this.zoneLabels.forEach((label) => label.destroy());
    this.zoneLabels = [];

    // Create new graphics for zone visualization
    this.zoneGraphics = this.scene.add.graphics();
    this.zoneGraphics.setDepth(100); // Above all board layers

    // Render each zone
    Object.entries(UI_ZONES).forEach(([key, zone]) => {
      if (zone.width > 0 && zone.height > 0) {
        // Check if this is a support zone and determine visibility
        const isPlayerSupportSlot = key === "PLAYER_SUPPORT_SLOT";
        const isOpponentSupportSlot = key === "OPPONENT_SUPPORT_SLOT";

        // Player support slot only shows when player support is visible
        if (isPlayerSupportSlot && !this.playerSupportVisible) {
          return; // Don't render
        }

        // Opponent support slot only shows when opponent support is visible
        if (isOpponentSupportSlot && !this.opponentSupportVisible) {
          return; // Don't render
        }

        // Check if this is an active area element and calculate x offset based on support visibility
        const isPlayerActive = key.startsWith("PLAYER_ACTIVE_");
        const isOpponentActive = key.startsWith("OPPONENT_ACTIVE_");
        const isActiveZone =
          key === "PLAYER_ACTIVE_ZONE" || key === "OPPONENT_ACTIVE_ZONE";
        let xOffset = 0;

        if (isPlayerActive && this.playerSupportVisible) {
          // Player active elements slide left when player support visible
          xOffset = -this.SLIDE_DISTANCE;
        } else if (isOpponentActive && this.opponentSupportVisible) {
          // Opponent active elements slide right when opponent support visible
          xOffset = this.SLIDE_DISTANCE;
        } else if (isActiveZone) {
          // Handle the active zone boxes themselves (for backward compatibility)
          if (key === "PLAYER_ACTIVE_ZONE" && this.playerSupportVisible) {
            xOffset = -this.SLIDE_DISTANCE;
          } else if (
            key === "OPPONENT_ACTIVE_ZONE" &&
            this.opponentSupportVisible
          ) {
            xOffset = this.SLIDE_DISTANCE;
          }
        }

        // Calculate final x position with offset
        const finalX = zone.x + xOffset;

        // Draw filled rectangle with semi-transparent color
        this.zoneGraphics!.fillStyle(zone.color, 0.3);
        this.zoneGraphics!.fillRect(finalX, zone.y, zone.width, zone.height);

        // Draw border
        this.zoneGraphics!.lineStyle(2, zone.color, 1);
        this.zoneGraphics!.strokeRect(finalX, zone.y, zone.width, zone.height);

        // Add label text (skip for small DP indicator boxes)
        const isDPIndicator = key.includes("DP_INDICATOR");
        if (!isDPIndicator) {
          const labelText = this.scene.add.text(
            finalX + 5, // Use finalX so label follows the zone
            zone.y + 5,
            zone.label,
            {
              fontSize: "12px",
              fontFamily: FONTS.UI,
              color: "#ffffff",
              backgroundColor: "#00000088",
              padding: { x: 4, y: 2 },
            }
          );
          labelText.setDepth(101);
          labelText.setData("zoneKey", key); // Store zone key for later reference
          this.add(labelText);
          this.zoneLabels.push(labelText);
        }

        console.log(`📦 [BattleBoard] Zone rendered: ${zone.label}`);
      }
    });

    this.add(this.zoneGraphics);
    console.log("✨ [BattleBoard] All zones rendered");
  }

  /**
   * Create info text displays for the 6 text zones
   */
  private createInfoTexts(): void {
    console.log("📝 [BattleBoard] Creating info text displays...");

    // Get zone definitions for positioning
    const topZone = UI_ZONES.INFO_AREA_TOP;
    const bottomZone = UI_ZONES.INFO_AREA_BOTTOM;
    const oppInfo1Zone = UI_ZONES.OPPONENT_INFO_1;
    const oppInfo2Zone = UI_ZONES.OPPONENT_INFO_2;
    const playerInfo1Zone = UI_ZONES.PLAYER_INFO_1;
    const playerInfo2Zone = UI_ZONES.PLAYER_INFO_2;

    // Create top info text (left-aligned)
    this.infoTopText = this.scene.add.text(
      topZone.x + 10,
      topZone.y + topZone.height / 2,
      this.infoTop,
      {
        fontSize: "20px",
        fontFamily: FONTS.HEADING,
        color: "#ffffff",
      }
    );
    this.infoTopText.setOrigin(0, 0.5);
    this.infoTopText.setDepth(102);
    this.add(this.infoTopText);

    // Create bottom info text (left-aligned)
    this.infoBottomText = this.scene.add.text(
      bottomZone.x + 10,
      bottomZone.y + bottomZone.height / 2,
      this.infoBottom,
      {
        fontSize: "20px",
        fontFamily: FONTS.HEADING,
        color: "#ffffff",
      }
    );
    this.infoBottomText.setOrigin(0, 0.5);
    this.infoBottomText.setDepth(102);
    this.add(this.infoBottomText);

    // Create opponent info 1 text (center-aligned, Rajdhani)
    this.opponentInfo1Text = this.scene.add.text(
      oppInfo1Zone.x + oppInfo1Zone.width / 2,
      oppInfo1Zone.y + oppInfo1Zone.height / 2,
      this.opponentInfo1,
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentInfo1Text.setOrigin(0.5, 0.5);
    this.opponentInfo1Text.setDepth(102);
    this.add(this.opponentInfo1Text);

    // Create opponent info 2 text (center-aligned, Rajdhani)
    this.opponentInfo2Text = this.scene.add.text(
      oppInfo2Zone.x + oppInfo2Zone.width / 2,
      oppInfo2Zone.y + oppInfo2Zone.height / 2,
      this.opponentInfo2,
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentInfo2Text.setOrigin(0.5, 0.5);
    this.opponentInfo2Text.setDepth(102);
    this.add(this.opponentInfo2Text);

    // Create player info 1 text (center-aligned, Rajdhani)
    this.playerInfo1Text = this.scene.add.text(
      playerInfo1Zone.x + playerInfo1Zone.width / 2,
      playerInfo1Zone.y + playerInfo1Zone.height / 2,
      this.playerInfo1,
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerInfo1Text.setOrigin(0.5, 0.5);
    this.playerInfo1Text.setDepth(102);
    this.add(this.playerInfo1Text);

    // Create player info 2 text (center-aligned, Rajdhani)
    this.playerInfo2Text = this.scene.add.text(
      playerInfo2Zone.x + playerInfo2Zone.width / 2,
      playerInfo2Zone.y + playerInfo2Zone.height / 2,
      this.playerInfo2,
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerInfo2Text.setOrigin(0.5, 0.5);
    this.playerInfo2Text.setDepth(102);
    this.add(this.playerInfo2Text);

    // Create deck count texts
    const playerDeckCountZone = UI_ZONES.PLAYER_DECK_COUNT;
    const opponentDeckCountZone = UI_ZONES.OPPONENT_DECK_COUNT;

    // Player deck count text (center-aligned, Rajdhani)
    this.playerDeckCountText = this.scene.add.text(
      playerDeckCountZone.x + playerDeckCountZone.width / 2,
      playerDeckCountZone.y + playerDeckCountZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ff0000", // Red for 0
      }
    );
    this.playerDeckCountText.setOrigin(0.5, 0.5);
    this.playerDeckCountText.setDepth(102);
    this.add(this.playerDeckCountText);

    // Opponent deck count text (center-aligned, Rajdhani)
    this.opponentDeckCountText = this.scene.add.text(
      opponentDeckCountZone.x + opponentDeckCountZone.width / 2,
      opponentDeckCountZone.y + opponentDeckCountZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ff0000", // Red for 0
      }
    );
    this.opponentDeckCountText.setOrigin(0.5, 0.5);
    this.opponentDeckCountText.setDepth(102);
    this.add(this.opponentDeckCountText);

    // Get trash count zones
    const playerTrashCountZone = UI_ZONES.PLAYER_TRASH_COUNT;
    const opponentTrashCountZone = UI_ZONES.OPPONENT_TRASH_COUNT;

    // Player trash count text (center-aligned, Rajdhani)
    this.playerTrashCountText = this.scene.add.text(
      playerTrashCountZone.x + playerTrashCountZone.width / 2,
      playerTrashCountZone.y + playerTrashCountZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerTrashCountText.setOrigin(0.5, 0.5);
    this.playerTrashCountText.setDepth(102);
    this.add(this.playerTrashCountText);

    // Opponent trash count text (center-aligned, Rajdhani)
    this.opponentTrashCountText = this.scene.add.text(
      opponentTrashCountZone.x + opponentTrashCountZone.width / 2,
      opponentTrashCountZone.y + opponentTrashCountZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentTrashCountText.setOrigin(0.5, 0.5);
    this.opponentTrashCountText.setDepth(102);
    this.add(this.opponentTrashCountText);

    // Get DP count zones
    const playerDPCountZone = UI_ZONES.PLAYER_ACTIVE_DP_COUNT;
    const opponentDPCountZone = UI_ZONES.OPPONENT_ACTIVE_DP_COUNT;

    // Player DP total text (center-aligned, Rajdhani)
    this.playerDPTotalText = this.scene.add.text(
      playerDPCountZone.x + playerDPCountZone.width / 2,
      playerDPCountZone.y + playerDPCountZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerDPTotalText.setOrigin(0.5, 0.5);
    this.playerDPTotalText.setDepth(102);
    this.add(this.playerDPTotalText);

    // Opponent DP total text (center-aligned, Rajdhani)
    this.opponentDPTotalText = this.scene.add.text(
      opponentDPCountZone.x + opponentDPCountZone.width / 2,
      opponentDPCountZone.y + opponentDPCountZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentDPTotalText.setOrigin(0.5, 0.5);
    this.opponentDPTotalText.setDepth(102);
    this.add(this.opponentDPTotalText);

    // Create DP indicator graphics (8 per player)
    for (let i = 1; i <= 8; i++) {
      // Player indicators
      const playerIndicatorZoneKey = `PLAYER_ACTIVE_DP_INDICATOR_${i}` as keyof typeof UI_ZONES;
      const playerIndicatorZone = UI_ZONES[playerIndicatorZoneKey];

      const playerIndicator = this.scene.add.graphics();
      playerIndicator.fillStyle(0x333333, 1); // Dark gray (off state)
      playerIndicator.fillRect(
        playerIndicatorZone.x,
        playerIndicatorZone.y,
        playerIndicatorZone.width,
        playerIndicatorZone.height
      );
      playerIndicator.setDepth(101);
      this.add(playerIndicator);
      this.playerDPIndicators.push(playerIndicator);

      // Opponent indicators
      const opponentIndicatorZoneKey = `OPPONENT_ACTIVE_DP_INDICATOR_${i}` as keyof typeof UI_ZONES;
      const opponentIndicatorZone = UI_ZONES[opponentIndicatorZoneKey];

      const opponentIndicator = this.scene.add.graphics();
      opponentIndicator.fillStyle(0x333333, 1); // Dark gray (off state)
      opponentIndicator.fillRect(
        opponentIndicatorZone.x,
        opponentIndicatorZone.y,
        opponentIndicatorZone.width,
        opponentIndicatorZone.height
      );
      opponentIndicator.setDepth(101);
      this.add(opponentIndicator);
      this.opponentDPIndicators.push(opponentIndicator);
    }

    // Create active digimon name and X effect texts
    const playerNameZone = UI_ZONES.PLAYER_ACTIVE_DIGIMON_NAME;
    const opponentNameZone = UI_ZONES.OPPONENT_ACTIVE_DIGIMON_NAME;
    const playerXEffectZone = UI_ZONES.PLAYER_ACTIVE_X_EFFECT;
    const opponentXEffectZone = UI_ZONES.OPPONENT_ACTIVE_X_EFFECT;

    // Player active digimon name text (center-aligned)
    this.playerActiveDigimonNameText = this.scene.add.text(
      playerNameZone.x + playerNameZone.width / 2,
      playerNameZone.y + playerNameZone.height / 2,
      "",
      {
        fontSize: "18px",
        fontFamily: FONTS.HEADING,
        color: "#ffffff",
      }
    );
    this.playerActiveDigimonNameText.setOrigin(0.5, 0.5);
    this.playerActiveDigimonNameText.setDepth(102);
    this.add(this.playerActiveDigimonNameText);

    // Opponent active digimon name text (center-aligned)
    this.opponentActiveDigimonNameText = this.scene.add.text(
      opponentNameZone.x + opponentNameZone.width / 2,
      opponentNameZone.y + opponentNameZone.height / 2,
      "",
      {
        fontSize: "18px",
        fontFamily: FONTS.HEADING,
        color: "#ffffff",
      }
    );
    this.opponentActiveDigimonNameText.setOrigin(0.5, 0.5);
    this.opponentActiveDigimonNameText.setDepth(102);
    this.add(this.opponentActiveDigimonNameText);

    // Player active X effect text (center-aligned)
    this.playerActiveXEffectText = this.scene.add.text(
      playerXEffectZone.x + playerXEffectZone.width / 2,
      playerXEffectZone.y + playerXEffectZone.height / 2,
      "",
      {
        fontSize: "16px",
        fontFamily: FONTS.UI,
        color: "#ffffff",
      }
    );
    this.playerActiveXEffectText.setOrigin(0.5, 0.5);
    this.playerActiveXEffectText.setDepth(102);
    this.add(this.playerActiveXEffectText);

    // Opponent active X effect text (center-aligned)
    this.opponentActiveXEffectText = this.scene.add.text(
      opponentXEffectZone.x + opponentXEffectZone.width / 2,
      opponentXEffectZone.y + opponentXEffectZone.height / 2,
      "",
      {
        fontSize: "16px",
        fontFamily: FONTS.UI,
        color: "#ffffff",
      }
    );
    this.opponentActiveXEffectText.setOrigin(0.5, 0.5);
    this.opponentActiveXEffectText.setDepth(102);
    this.add(this.opponentActiveXEffectText);

    // Create active attack power texts
    const playerAttackCZone = UI_ZONES.PLAYER_ACTIVE_ATTACK_C;
    const playerAttackTZone = UI_ZONES.PLAYER_ACTIVE_ATTACK_T;
    const playerAttackXZone = UI_ZONES.PLAYER_ACTIVE_ATTACK_X;
    const opponentAttackCZone = UI_ZONES.OPPONENT_ACTIVE_ATTACK_C;
    const opponentAttackTZone = UI_ZONES.OPPONENT_ACTIVE_ATTACK_T;
    const opponentAttackXZone = UI_ZONES.OPPONENT_ACTIVE_ATTACK_X;

    // Player attack C text (left-aligned, large numbers)
    this.playerAttackCText = this.scene.add.text(
      playerAttackCZone.x,
      playerAttackCZone.y + playerAttackCZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerAttackCText.setOrigin(0, 0.5);
    this.playerAttackCText.setDepth(102);
    this.add(this.playerAttackCText);

    // Player attack T text (left-aligned, large numbers)
    this.playerAttackTText = this.scene.add.text(
      playerAttackTZone.x,
      playerAttackTZone.y + playerAttackTZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerAttackTText.setOrigin(0, 0.5);
    this.playerAttackTText.setDepth(102);
    this.add(this.playerAttackTText);

    // Player attack X text (left-aligned, large numbers)
    this.playerAttackXText = this.scene.add.text(
      playerAttackXZone.x,
      playerAttackXZone.y + playerAttackXZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.playerAttackXText.setOrigin(0, 0.5);
    this.playerAttackXText.setDepth(102);
    this.add(this.playerAttackXText);

    // Opponent attack C text (left-aligned, large numbers)
    this.opponentAttackCText = this.scene.add.text(
      opponentAttackCZone.x,
      opponentAttackCZone.y + opponentAttackCZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentAttackCText.setOrigin(0, 0.5);
    this.opponentAttackCText.setDepth(102);
    this.add(this.opponentAttackCText);

    // Opponent attack T text (left-aligned, large numbers)
    this.opponentAttackTText = this.scene.add.text(
      opponentAttackTZone.x,
      opponentAttackTZone.y + opponentAttackTZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentAttackTText.setOrigin(0, 0.5);
    this.opponentAttackTText.setDepth(102);
    this.add(this.opponentAttackTText);

    // Opponent attack X text (left-aligned, large numbers)
    this.opponentAttackXText = this.scene.add.text(
      opponentAttackXZone.x,
      opponentAttackXZone.y + opponentAttackXZone.height / 2,
      "0",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.opponentAttackXText.setOrigin(0, 0.5);
    this.opponentAttackXText.setDepth(102);
    this.add(this.opponentAttackXText);

    console.log("✅ [BattleBoard] Info texts created");
  }

  /**
   * Update active digimon name and X effect based on top active card
   * Shows info from active-2 → active-1 → active-0 (top card priority)
   * Also manages HP display: only topmost card shows HP
   */
  private updateActiveDigimonInfo(owner: "player" | "opponent"): void {
    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = cards.find((c) => c.position === pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    // Turn off HP display for ALL active cards first
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = cards.find((c) => c.position === pos);
      if (card && card.cardObject) {
        card.cardObject.setDisplayHP(false);
      }
    }

    // Get text elements
    const nameText = owner === "player" ? this.playerActiveDigimonNameText : this.opponentActiveDigimonNameText;
    const xEffectText = owner === "player" ? this.playerActiveXEffectText : this.opponentActiveXEffectText;

    if (topActiveCard && nameText && xEffectText) {
      // Update with top card's data (all caps)
      nameText.setText((topActiveCard.cardData.name || "").toUpperCase());
      xEffectText.setText((topActiveCard.cardData.xEffect || "").toUpperCase());

      // Update attack powers with animation
      this.setAttackPower(owner, "C", topActiveCard.cardData.cPow);
      this.setAttackPower(owner, "T", topActiveCard.cardData.tPow);
      this.setAttackPower(owner, "X", topActiveCard.cardData.xPow);

      // Show HP for topmost active card only
      if (topActiveCard.cardObject) {
        // Enable display first (makes it visible), then set HP (animates counting)
        topActiveCard.cardObject.setDisplayHP(true);
        topActiveCard.cardObject.setHP(topActiveCard.cardData.hp);
        console.log(`✅ [BattleBoard] HP display enabled for top ${owner} active card: ${topActiveCard.cardData.name} (HP: ${topActiveCard.cardData.hp})`);
      }
    } else {
      // No active cards, clear text and reset attack powers
      if (nameText) nameText.setText("");
      if (xEffectText) xEffectText.setText("");

      this.setAttackPower(owner, "C", 0);
      this.setAttackPower(owner, "T", 0);
      this.setAttackPower(owner, "X", 0);
    }
  }

  /**
   * Set attack power with animated counting
   * @param owner - "player" or "opponent"
   * @param type - "C", "T", or "X" attack type
   * @param value - New attack power value
   */
  private setAttackPower(owner: "player" | "opponent", type: "C" | "T" | "X", value: number): void {
    // Get current values and text elements based on owner and type
    let currentValue: number;
    let textElement: Phaser.GameObjects.Text | undefined;
    let tweenProperty: string;

    if (owner === "player") {
      if (type === "C") {
        currentValue = this.playerCurrentAttackC;
        textElement = this.playerAttackCText;
        tweenProperty = "playerCurrentAttackC";

        // Cancel existing tween if any
        if (this.playerAttackCTween) {
          this.playerAttackCTween.stop();
          this.playerAttackCTween.remove();
        }
      } else if (type === "T") {
        currentValue = this.playerCurrentAttackT;
        textElement = this.playerAttackTText;
        tweenProperty = "playerCurrentAttackT";

        if (this.playerAttackTTween) {
          this.playerAttackTTween.stop();
          this.playerAttackTTween.remove();
        }
      } else {
        currentValue = this.playerCurrentAttackX;
        textElement = this.playerAttackXText;
        tweenProperty = "playerCurrentAttackX";

        if (this.playerAttackXTween) {
          this.playerAttackXTween.stop();
          this.playerAttackXTween.remove();
        }
      }
    } else {
      if (type === "C") {
        currentValue = this.opponentCurrentAttackC;
        textElement = this.opponentAttackCText;
        tweenProperty = "opponentCurrentAttackC";

        if (this.opponentAttackCTween) {
          this.opponentAttackCTween.stop();
          this.opponentAttackCTween.remove();
        }
      } else if (type === "T") {
        currentValue = this.opponentCurrentAttackT;
        textElement = this.opponentAttackTText;
        tweenProperty = "opponentCurrentAttackT";

        if (this.opponentAttackTTween) {
          this.opponentAttackTTween.stop();
          this.opponentAttackTTween.remove();
        }
      } else {
        currentValue = this.opponentCurrentAttackX;
        textElement = this.opponentAttackXText;
        tweenProperty = "opponentCurrentAttackX";

        if (this.opponentAttackXTween) {
          this.opponentAttackXTween.stop();
          this.opponentAttackXTween.remove();
        }
      }
    }

    if (!textElement) return;

    // If same value, no animation needed
    if (currentValue === value) {
      return;
    }

    // Animate the counting
    const tween = this.scene.tweens.add({
      targets: this,
      [tweenProperty]: value,
      duration: 500,
      ease: "Power2",
      onUpdate: () => {
        const current = Math.floor((this as any)[tweenProperty]);
        textElement!.setText(current.toString());
      },
      onComplete: () => {
        // Ensure final value is exact
        textElement!.setText(value.toString());
      },
    });

    // Store tween reference to cancel if needed
    if (owner === "player") {
      if (type === "C") this.playerAttackCTween = tween;
      else if (type === "T") this.playerAttackTTween = tween;
      else this.playerAttackXTween = tween;
    } else {
      if (type === "C") this.opponentAttackCTween = tween;
      else if (type === "T") this.opponentAttackTTween = tween;
      else this.opponentAttackXTween = tween;
    }
  }

  /**
   * Set HP for top active card (for debug/testing)
   * @param owner - "player" or "opponent"
   * @param hp - New HP value
   */
  private setActiveHP(owner: "player" | "opponent", hp: number): void {
    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = cards.find((c) => c.position === pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    if (topActiveCard && topActiveCard.cardObject) {
      topActiveCard.cardObject.setHP(hp);
      console.log(`✅ [BattleBoard] HP updated for top ${owner} active card: ${topActiveCard.cardData.name} (HP: ${hp})`);
    } else {
      console.log(`⚠️ [BattleBoard] No active card found for ${owner}, cannot update HP`);
    }
  }

  /**
   * Update deck and trash count text with color coding
   * Deck Color: >10 white, <10 yellow, 0 red
   * Trash Color: white
   */
  private updateDeckCountText(): void {
    // Update player deck count
    if (this.playerDeckCountText) {
      const playerCount = this.playerDeckCount;
      this.playerDeckCountText.setText(playerCount.toString());

      // Color coding
      if (playerCount === 0) {
        this.playerDeckCountText.setColor("#ff0000"); // Red
      } else if (playerCount < 10) {
        this.playerDeckCountText.setColor("#ffff00"); // Yellow
      } else {
        this.playerDeckCountText.setColor("#ffffff"); // White
      }
    }

    // Update opponent deck count
    if (this.opponentDeckCountText) {
      const opponentCount = this.opponentDeckCount;
      this.opponentDeckCountText.setText(opponentCount.toString());

      // Color coding
      if (opponentCount === 0) {
        this.opponentDeckCountText.setColor("#ff0000"); // Red
      } else if (opponentCount < 10) {
        this.opponentDeckCountText.setColor("#ffff00"); // Yellow
      } else {
        this.opponentDeckCountText.setColor("#ffffff"); // White
      }
    }

    // Update player trash count
    if (this.playerTrashCountText) {
      const playerTrashCount = this.playerTrashCount;
      this.playerTrashCountText.setText(playerTrashCount.toString());
    }

    // Update opponent trash count
    if (this.opponentTrashCountText) {
      const opponentTrashCount = this.opponentTrashCount;
      this.opponentTrashCountText.setText(opponentTrashCount.toString());
    }
  }

  /**
   * Refresh DP card depths so they stack correctly
   * With reverse rendering: lower slot number should appear on top
   * Called after any DP pile changes
   */
  private refreshDPCardDepths(owner: "player" | "opponent"): void {
    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    // Get all DP cards and sort by slot number (descending for reverse rendering)
    const dpCards = cards
      .filter((c) => c.position.startsWith("dp-"))
      .sort((a, b) => {
        const slotA = parseInt(a.position.split("-")[1]!);
        const slotB = parseInt(b.position.split("-")[1]!);
        return slotB - slotA; // Reversed: higher slot first
      });

    // Set depths sequentially (higher slot = lower depth = behind, lower slot = higher depth = on top)
    dpCards.forEach((card, index) => {
      if (card.cardObject) {
        card.cardObject.setDepth(50 + index);
      }
    });
  }

  /**
   * Update DP display (total DP points and indicators)
   * Calculates total DP from cards in DP pile (sum of dpb property)
   * Lights up indicators based on number of cards in DP pile (max 8)
   * Animates the DP number counting up or down
   */
  private updateDPDisplay(): void {
    // Calculate player total DP
    const playerDPCards = this.playerCards.filter((c) => c.position.startsWith("dp-"));
    const playerTotalDP = playerDPCards.reduce((sum, c) => sum + c.cardData.dpb, 0);
    const playerCardCount = playerDPCards.length;

    // Animate player DP total text (count up/down)
    if (this.playerDPTotalText && playerTotalDP !== this.playerCurrentDP) {
      // Cancel existing tween if any
      if (this.playerDPTween) {
        this.playerDPTween.stop();
      }

      // Create tween to animate the number
      const startValue = this.playerCurrentDP;
      const targetValue = playerTotalDP;

      this.playerDPTween = this.scene.tweens.addCounter({
        from: startValue,
        to: targetValue,
        duration: 300, // Fixed 300ms to sync with card movement
        ease: "Linear",
        onUpdate: (tween) => {
          const value = tween.getValue();
          if (this.playerDPTotalText && value !== null) {
            this.playerDPTotalText.setText(Math.round(value).toString());
          }
        },
        onComplete: () => {
          this.playerCurrentDP = targetValue;
        },
      });
    }

    // Update player DP indicators (light up based on card count, max 8)
    this.playerDPIndicators.forEach((indicator, index) => {
      const shouldLight = index < playerCardCount;
      indicator.clear();

      if (shouldLight) {
        // Lit state - pure white
        indicator.fillStyle(0xffffff, 1);
      } else {
        // Off state - dark gray
        indicator.fillStyle(0x333333, 1);
      }

      // Get zone for this indicator
      const zoneKey = `PLAYER_ACTIVE_DP_INDICATOR_${index + 1}` as keyof typeof UI_ZONES;
      const zone = UI_ZONES[zoneKey];
      indicator.fillRect(zone.x, zone.y, zone.width, zone.height);
    });

    // Calculate opponent total DP
    const opponentDPCards = this.opponentCards.filter((c) => c.position.startsWith("dp-"));
    const opponentTotalDP = opponentDPCards.reduce((sum, c) => sum + c.cardData.dpb, 0);
    const opponentCardCount = opponentDPCards.length;

    // Animate opponent DP total text (count up/down)
    if (this.opponentDPTotalText && opponentTotalDP !== this.opponentCurrentDP) {
      // Cancel existing tween if any
      if (this.opponentDPTween) {
        this.opponentDPTween.stop();
      }

      // Create tween to animate the number
      const startValue = this.opponentCurrentDP;
      const targetValue = opponentTotalDP;

      this.opponentDPTween = this.scene.tweens.addCounter({
        from: startValue,
        to: targetValue,
        duration: 300, // Fixed 300ms to sync with card movement
        ease: "Linear",
        onUpdate: (tween) => {
          const value = tween.getValue();
          if (this.opponentDPTotalText && value !== null) {
            this.opponentDPTotalText.setText(Math.round(value).toString());
          }
        },
        onComplete: () => {
          this.opponentCurrentDP = targetValue;
        },
      });
    }

    // Update opponent DP indicators (light up based on card count, max 8)
    this.opponentDPIndicators.forEach((indicator, index) => {
      const shouldLight = index < opponentCardCount;
      indicator.clear();

      if (shouldLight) {
        // Lit state - pure white
        indicator.fillStyle(0xffffff, 1);
      } else {
        // Off state - dark gray
        indicator.fillStyle(0x333333, 1);
      }

      // Get zone for this indicator
      const zoneKey = `OPPONENT_ACTIVE_DP_INDICATOR_${index + 1}` as keyof typeof UI_ZONES;
      const zone = UI_ZONES[zoneKey];
      indicator.fillRect(zone.x, zone.y, zone.width, zone.height);
    });

    console.log(
      `📊 [BattleBoard] DP updated - Player: ${playerTotalDP} (${playerCardCount} cards), Opponent: ${opponentTotalDP} (${opponentCardCount} cards)`
    );
  }

  /**
   * Update zone visibility based on current board state
   * Re-renders zones to show/hide support zones
   */
  public updateZoneVisibility(): void {
    // Clear existing zones
    if (this.zoneGraphics) {
      this.zoneGraphics.clear();
    }

    // Clear existing labels
    this.zoneLabels.forEach((label) => label.destroy());
    this.zoneLabels = [];

    // Re-render zones with new state
    this.renderZones();
  }

  /**
   * Get board dimensions
   */
  public getDimensions(): { width: number; height: number } {
    return {
      width: this.boardWidth,
      height: this.boardHeight,
    };
  }

  /**
   * Set player support visibility
   * Controls Layer 1 (mask) and Layer 3 (active area slide)
   * @param visible - Whether player support should be visible
   * @param duration - Animation duration in ms (default: 400)
   */
  public setPlayerSupportVisible(
    visible: boolean,
    duration: number = 400
  ): void {
    if (this.playerSupportVisible === visible) {
      return;
    }

    console.log(
      `🎬 [BattleBoard] Player support: ${this.playerSupportVisible} → ${visible}`
    );
    this.playerSupportVisible = visible;
    useBattleBoardStore.getState().setPlayerSupportVisible(visible);

    // Update Layer 1 (P1 mask) - hide when support visible
    if (this.layer1) {
      this.scene.tweens.add({
        targets: this.layer1,
        alpha: visible ? 0 : 1, // Hide mask when support visible
        duration: duration,
        ease: "Power2",
      });
    }

    // Update Layer 3 (P1 active area) - slide left when support visible
    if (this.layer3) {
      this.scene.tweens.add({
        targets: this.layer3,
        x: visible ? -this.SLIDE_DISTANCE : 0,
        duration: duration,
        ease: "Power2",
      });
    }

    // Re-render zones to update visibility
    this.renderZones();

    // Reposition all player cards to match new zone positions
    this.repositionAllCards("player", duration);
  }

  /**
   * Set opponent support visibility
   * Controls Layer 2 (mask) and Layer 4 (active area slide)
   * @param visible - Whether opponent support should be visible
   * @param duration - Animation duration in ms (default: 400)
   */
  public setOpponentSupportVisible(
    visible: boolean,
    duration: number = 400
  ): void {
    if (this.opponentSupportVisible === visible) {
      return;
    }

    console.log(
      `🎬 [BattleBoard] Opponent support: ${this.opponentSupportVisible} → ${visible}`
    );
    this.opponentSupportVisible = visible;
    useBattleBoardStore.getState().setOpponentSupportVisible(visible);

    // Update Layer 2 (P2 mask) - hide when support visible
    if (this.layer2) {
      this.scene.tweens.add({
        targets: this.layer2,
        alpha: visible ? 0 : 1, // Hide mask when support visible
        duration: duration,
        ease: "Power2",
      });
    }

    // Update Layer 4 (P2 active area) - slide right when support visible
    if (this.layer4) {
      this.scene.tweens.add({
        targets: this.layer4,
        x: visible ? this.SLIDE_DISTANCE : 0,
        duration: duration,
        ease: "Power2",
      });
    }

    // Re-render zones to update visibility
    this.renderZones();

    // Reposition all opponent cards to match new zone positions
    this.repositionAllCards("opponent", duration);
  }

  /**
   * Reposition all cards for a specific owner to match updated zone positions
   * Used when support visibility changes and zones shift
   * @param owner - "player" or "opponent"
   * @param duration - Animation duration in ms (default: 400)
   */
  private repositionAllCards(owner: "player" | "opponent", duration: number = 400): void {
    const cards = owner === "player" ? this.playerCards : this.opponentCards;

    console.log(`🔄 [BattleBoard] Repositioning ${owner} cards and UI elements for zone shift...`);

    // Reposition cards
    cards.forEach((clientCard) => {
      if (!clientCard.cardObject) {
        return; // Skip cards without visual objects
      }

      // Get new position based on updated zones
      const newPos = this.getCardPosition(clientCard.position, clientCard.owner);

      // Animate card to new position
      this.scene.tweens.add({
        targets: clientCard.cardObject,
        x: newPos.x,
        y: newPos.y,
        duration: duration,
        ease: "Power2",
      });
    });

    // Reposition deck count text
    if (owner === "player" && this.playerDeckCountText) {
      const deckCountZone = UI_ZONES.PLAYER_DECK_COUNT;
      this.scene.tweens.add({
        targets: this.playerDeckCountText,
        x: deckCountZone.x + deckCountZone.width / 2,
        y: deckCountZone.y + deckCountZone.height / 2,
        duration: duration,
        ease: "Power2",
      });
    } else if (owner === "opponent" && this.opponentDeckCountText) {
      const deckCountZone = UI_ZONES.OPPONENT_DECK_COUNT;
      this.scene.tweens.add({
        targets: this.opponentDeckCountText,
        x: deckCountZone.x + deckCountZone.width / 2,
        y: deckCountZone.y + deckCountZone.height / 2,
        duration: duration,
        ease: "Power2",
      });
    }

    // Reposition trash count text
    if (owner === "player" && this.playerTrashCountText) {
      const trashCountZone = UI_ZONES.PLAYER_TRASH_COUNT;
      this.scene.tweens.add({
        targets: this.playerTrashCountText,
        x: trashCountZone.x + trashCountZone.width / 2,
        y: trashCountZone.y + trashCountZone.height / 2,
        duration: duration,
        ease: "Power2",
      });
    } else if (owner === "opponent" && this.opponentTrashCountText) {
      const trashCountZone = UI_ZONES.OPPONENT_TRASH_COUNT;
      this.scene.tweens.add({
        targets: this.opponentTrashCountText,
        x: trashCountZone.x + trashCountZone.width / 2,
        y: trashCountZone.y + trashCountZone.height / 2,
        duration: duration,
        ease: "Power2",
      });
    }

    // Reposition DP total text with offset
    if (owner === "player" && this.playerDPTotalText) {
      const dpTotalZone = UI_ZONES.PLAYER_ACTIVE_DP_COUNT;
      const playerOffset = this.playerSupportVisible ? -this.SLIDE_DISTANCE : 0;
      this.scene.tweens.add({
        targets: this.playerDPTotalText,
        x: dpTotalZone.x + dpTotalZone.width / 2 + playerOffset,
        y: dpTotalZone.y + dpTotalZone.height / 2,
        duration: duration,
        ease: "Power2",
      });
    } else if (owner === "opponent" && this.opponentDPTotalText) {
      const dpTotalZone = UI_ZONES.OPPONENT_ACTIVE_DP_COUNT;
      const opponentOffset = this.opponentSupportVisible ? this.SLIDE_DISTANCE : 0;
      this.scene.tweens.add({
        targets: this.opponentDPTotalText,
        x: dpTotalZone.x + dpTotalZone.width / 2 + opponentOffset,
        y: dpTotalZone.y + dpTotalZone.height / 2,
        duration: duration,
        ease: "Power2",
      });
    }

    // Reposition DP indicators by tweening their x position
    if (owner === "player") {
      const playerOffset = this.playerSupportVisible ? -this.SLIDE_DISTANCE : 0;
      this.playerDPIndicators.forEach((indicator) => {
        this.scene.tweens.add({
          targets: indicator,
          x: playerOffset,
          duration: duration,
          ease: "Power2",
        });
      });
    } else {
      const opponentOffset = this.opponentSupportVisible ? this.SLIDE_DISTANCE : 0;
      this.opponentDPIndicators.forEach((indicator) => {
        this.scene.tweens.add({
          targets: indicator,
          x: opponentOffset,
          duration: duration,
          ease: "Power2",
        });
      });
    }

    // Reposition active digimon name and X effect texts with offset
    if (owner === "player") {
      const playerOffset = this.playerSupportVisible ? -this.SLIDE_DISTANCE : 0;

      if (this.playerActiveDigimonNameText) {
        const nameZone = UI_ZONES.PLAYER_ACTIVE_DIGIMON_NAME;
        this.scene.tweens.add({
          targets: this.playerActiveDigimonNameText,
          x: nameZone.x + nameZone.width / 2 + playerOffset,
          y: nameZone.y + nameZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      if (this.playerActiveXEffectText) {
        const xEffectZone = UI_ZONES.PLAYER_ACTIVE_X_EFFECT;
        this.scene.tweens.add({
          targets: this.playerActiveXEffectText,
          x: xEffectZone.x + xEffectZone.width / 2 + playerOffset,
          y: xEffectZone.y + xEffectZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      // Reposition player attack power texts (left-aligned)
      if (this.playerAttackCText) {
        const attackCZone = UI_ZONES.PLAYER_ACTIVE_ATTACK_C;
        this.scene.tweens.add({
          targets: this.playerAttackCText,
          x: attackCZone.x + playerOffset,
          y: attackCZone.y + attackCZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      if (this.playerAttackTText) {
        const attackTZone = UI_ZONES.PLAYER_ACTIVE_ATTACK_T;
        this.scene.tweens.add({
          targets: this.playerAttackTText,
          x: attackTZone.x + playerOffset,
          y: attackTZone.y + attackTZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      if (this.playerAttackXText) {
        const attackXZone = UI_ZONES.PLAYER_ACTIVE_ATTACK_X;
        this.scene.tweens.add({
          targets: this.playerAttackXText,
          x: attackXZone.x + playerOffset,
          y: attackXZone.y + attackXZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }
    } else {
      const opponentOffset = this.opponentSupportVisible ? this.SLIDE_DISTANCE : 0;

      if (this.opponentActiveDigimonNameText) {
        const nameZone = UI_ZONES.OPPONENT_ACTIVE_DIGIMON_NAME;
        this.scene.tweens.add({
          targets: this.opponentActiveDigimonNameText,
          x: nameZone.x + nameZone.width / 2 + opponentOffset,
          y: nameZone.y + nameZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      if (this.opponentActiveXEffectText) {
        const xEffectZone = UI_ZONES.OPPONENT_ACTIVE_X_EFFECT;
        this.scene.tweens.add({
          targets: this.opponentActiveXEffectText,
          x: xEffectZone.x + xEffectZone.width / 2 + opponentOffset,
          y: xEffectZone.y + xEffectZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      // Reposition opponent attack power texts (left-aligned)
      if (this.opponentAttackCText) {
        const attackCZone = UI_ZONES.OPPONENT_ACTIVE_ATTACK_C;
        this.scene.tweens.add({
          targets: this.opponentAttackCText,
          x: attackCZone.x + opponentOffset,
          y: attackCZone.y + attackCZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      if (this.opponentAttackTText) {
        const attackTZone = UI_ZONES.OPPONENT_ACTIVE_ATTACK_T;
        this.scene.tweens.add({
          targets: this.opponentAttackTText,
          x: attackTZone.x + opponentOffset,
          y: attackTZone.y + attackTZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }

      if (this.opponentAttackXText) {
        const attackXZone = UI_ZONES.OPPONENT_ACTIVE_ATTACK_X;
        this.scene.tweens.add({
          targets: this.opponentAttackXText,
          x: attackXZone.x + opponentOffset,
          y: attackXZone.y + attackXZone.height / 2,
          duration: duration,
          ease: "Power2",
        });
      }
    }

    console.log(`✅ [BattleBoard] Repositioned ${cards.length} ${owner} cards and UI elements`);
  }

  /**
   * Set zone visibility (for debug purposes)
   * @param visible - Whether to show zones and labels, and enable zone plotting
   */
  public setZonesVisible(visible: boolean): void {
    this.zonesVisible = visible;
    useBattleBoardStore.getState().setZonesVisible(visible);

    if (visible) {
      // Create zones if they don't exist
      if (!this.zoneGraphics) {
        this.renderZones();
      } else {
        // Show existing zones
        this.zoneGraphics.setVisible(true);
        this.zoneLabels.forEach((label) => {
          label.setVisible(true);
        });
      }

      // Enable zone plotting (click and drag to measure)
      this.enableZonePlotting();
    } else {
      // Hide zone graphics
      if (this.zoneGraphics) {
        this.zoneGraphics.setVisible(false);
      }

      // Hide zone labels
      this.zoneLabels.forEach((label) => {
        label.setVisible(false);
      });

      // Disable zone plotting
      this.disableZonePlotting();
    }

    console.log(`🎨 [BattleBoard] Zone visibility: ${visible ? "ON" : "OFF"} (plotting ${visible ? "enabled" : "disabled"})`);
  }

  /**
   * Create turn indicator
   * Initializes the turn indicator at the player turn zone
   */
  private createTurnIndicator(): void {
    const playerZone = UI_ZONES.PLAYER_TURN_INDICATOR;
    const centerX = playerZone.x + playerZone.width / 2;
    const centerY = playerZone.y + playerZone.height / 2;

    // Create turn indicator at player position (default)
    this.turnIndicator = new TurnIndicator(this.scene, centerX, centerY);
    this.add(this.turnIndicator);

    console.log("🔄 [BattleBoard] Turn indicator created at player position");
  }

  /**
   * Switch turn indicator between player and opponent
   * @param turn - Which player's turn it is
   */
  private switchTurn(turn: "player" | "opponent"): void {
    if (!this.turnIndicator) {
      console.warn("[BattleBoard] Turn indicator not initialized");
      return;
    }

    this.currentTurn = turn;

    // Get target zone based on turn
    const targetZone = turn === "player"
      ? UI_ZONES.PLAYER_TURN_INDICATOR
      : UI_ZONES.OPPONENT_TURN_INDICATOR;

    const targetY = targetZone.y + targetZone.height / 2;

    // Move indicator to new position with tween
    this.turnIndicator.moveTo(targetY, 500);

    console.log(`🔄 [BattleBoard] Turn switched to: ${turn}`);
  }

  /**
   * Enable zone plotting for debugging
   * Allows clicking and dragging to measure zones relative to board position
   */
  public enableZonePlotting(): void {
    // Create graphics for zone plotting
    this.zonePlottingGraphics = this.scene.add.graphics();
    this.zonePlottingGraphics.setDepth(10000); // Above everything

    // Make the board interactive for zone plotting
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, this.boardWidth, this.boardHeight),
      Phaser.Geom.Rectangle.Contains
    );

    // Setup input handlers
    this.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      // Get pointer position relative to board
      const localX = pointer.x - this.x;
      const localY = pointer.y - this.y;

      console.log(`🖱️ [Board Click] x: ${Math.round(localX)}, y: ${Math.round(localY)}`);

      // Start drag tracking
      this.isDraggingZone = true;
      this.zoneDragStartX = localX;
      this.zoneDragStartY = localY;
    });

    this.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.isDraggingZone && this.zonePlottingGraphics) {
        // Clear previous rectangle
        this.zonePlottingGraphics.clear();

        // Get pointer position relative to board
        const localX = pointer.x - this.x;
        const localY = pointer.y - this.y;

        // Calculate rectangle dimensions
        const rectX = Math.min(this.zoneDragStartX, localX);
        const rectY = Math.min(this.zoneDragStartY, localY);
        const rectWidth = Math.abs(localX - this.zoneDragStartX);
        const rectHeight = Math.abs(localY - this.zoneDragStartY);

        // Draw rectangle (absolute screen coordinates for graphics)
        const screenX = this.x + rectX;
        const screenY = this.y + rectY;

        this.zonePlottingGraphics.lineStyle(2, 0x00ff00, 1);
        this.zonePlottingGraphics.strokeRect(screenX, screenY, rectWidth, rectHeight);
        this.zonePlottingGraphics.fillStyle(0x00ff00, 0.2);
        this.zonePlottingGraphics.fillRect(screenX, screenY, rectWidth, rectHeight);
      }
    });

    this.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (this.isDraggingZone) {
        // Get pointer position relative to board
        const localX = pointer.x - this.x;
        const localY = pointer.y - this.y;

        // Calculate rectangle dimensions
        const rectX = Math.min(this.zoneDragStartX, localX);
        const rectY = Math.min(this.zoneDragStartY, localY);
        const rectWidth = Math.abs(localX - this.zoneDragStartX);
        const rectHeight = Math.abs(localY - this.zoneDragStartY);

        // Log drag completion (relative to board)
        console.log(
          `🎯 [Zone Complete] x: ${Math.round(rectX)}, y: ${Math.round(rectY)}, ` +
          `width: ${Math.round(rectWidth)}, height: ${Math.round(rectHeight)}`
        );

        this.isDraggingZone = false;

        // Clear the rectangle after a short delay
        setTimeout(() => {
          if (this.zonePlottingGraphics) {
            this.zonePlottingGraphics.clear();
          }
        }, 1000);
      }
    });

    console.log("🎮 [BattleBoard] Zone plotting enabled (coordinates relative to board)");
  }

  /**
   * Disable zone plotting
   */
  public disableZonePlotting(): void {
    // Remove interactive
    this.removeInteractive();

    // Clear and destroy graphics
    if (this.zonePlottingGraphics) {
      this.zonePlottingGraphics.clear();
      this.zonePlottingGraphics.destroy();
      this.zonePlottingGraphics = undefined;
    }

    // Remove all listeners
    this.off("pointerdown");
    this.off("pointermove");
    this.off("pointerup");

    console.log("🎮 [BattleBoard] Zone plotting disabled");
  }

  /**
   * Update board state
   * Called every frame if needed
   */
  public updateBoard(): void {
    // Board update logic here
  }

  /**
   * Clean up resources
   */
  public override destroy(fromScene?: boolean): void {
    // Destroy all 5 board layers
    if (this.layer0) this.layer0.destroy();
    if (this.layer1) this.layer1.destroy();
    if (this.layer2) this.layer2.destroy();
    if (this.layer3) this.layer3.destroy();
    if (this.layer4) this.layer4.destroy();

    if (this.boardGraphics) {
      this.boardGraphics.destroy();
    }

    if (this.zoneGraphics) {
      this.zoneGraphics.destroy();
    }

    // Destroy info text objects
    if (this.infoTopText) this.infoTopText.destroy();
    if (this.infoBottomText) this.infoBottomText.destroy();
    if (this.opponentInfo1Text) this.opponentInfo1Text.destroy();
    if (this.opponentInfo2Text) this.opponentInfo2Text.destroy();
    if (this.playerInfo1Text) this.playerInfo1Text.destroy();
    if (this.playerInfo2Text) this.playerInfo2Text.destroy();

    // Destroy deck count text objects
    if (this.playerDeckCountText) this.playerDeckCountText.destroy();
    if (this.opponentDeckCountText) this.opponentDeckCountText.destroy();

    // Destroy trash count text objects
    if (this.playerTrashCountText) this.playerTrashCountText.destroy();
    if (this.opponentTrashCountText) this.opponentTrashCountText.destroy();

    // Destroy DP total text objects
    if (this.playerDPTotalText) this.playerDPTotalText.destroy();
    if (this.opponentDPTotalText) this.opponentDPTotalText.destroy();

    // Destroy active digimon name and X effect texts
    if (this.playerActiveDigimonNameText) this.playerActiveDigimonNameText.destroy();
    if (this.opponentActiveDigimonNameText) this.opponentActiveDigimonNameText.destroy();
    if (this.playerActiveXEffectText) this.playerActiveXEffectText.destroy();
    if (this.opponentActiveXEffectText) this.opponentActiveXEffectText.destroy();

    // Destroy DP indicator graphics
    this.playerDPIndicators.forEach((indicator) => indicator.destroy());
    this.opponentDPIndicators.forEach((indicator) => indicator.destroy());

    // Stop and remove DP animation tweens
    if (this.playerDPTween) {
      this.playerDPTween.stop();
      this.playerDPTween.remove();
    }
    if (this.opponentDPTween) {
      this.opponentDPTween.stop();
      this.opponentDPTween.remove();
    }

    // Destroy turn indicator
    if (this.turnIndicator) {
      this.turnIndicator.destroy();
    }

    super.destroy(fromScene);
  }
}
