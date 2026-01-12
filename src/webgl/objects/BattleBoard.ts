import Phaser from "phaser";
import { BattleBoardEventBus } from "../eventBuses/BattleBoardEventBus";
import { useBattleBoardStore } from "../store/battleBoardStore";
import { FONTS } from "../loaders/fontAssets";
import { type Card as CardData } from "../loaders/cardData";
import { Card } from "./Card";
import { SHOW_DEBUG_BATTLE_BOARD_ZONES } from "../config";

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
  },
  INFO_AREA_BOTTOM: {
    x: 40,
    y: 679,
    width: 1192,
    height: 37,
    color: 0x4ecdc4, // Teal
    label: "Info Area (Bottom)",
  },
  OPPONENT_INFO_1: {
    x: 130,
    y: 57,
    width: 515,
    height: 33,
    color: 0xf39c12, // Orange
    label: "Opponent Info 1",
  },
  OPPONENT_INFO_2: {
    x: 660,
    y: 57,
    width: 475,
    height: 33,
    color: 0xe67e22, // Dark Orange
    label: "Opponent Info 2",
  },
  PLAYER_INFO_1: {
    x: 130,
    y: 630,
    width: 515,
    height: 33,
    color: 0x3498db, // Blue
    label: "Player Info 1",
  },
  PLAYER_INFO_2: {
    x: 660,
    y: 630,
    width: 475,
    height: 33,
    color: 0x2980b9, // Dark Blue
    label: "Player Info 2",
  },
  // Win indicators (3 per player, stacked vertically)
  OPPONENT_WIN_INDICATOR_1: {
    x: 131,
    y: 105,
    width: 116,
    height: 43,
    color: 0xe74c3c, // Bright Red
    label: "Opp Win 1",
  },
  OPPONENT_WIN_INDICATOR_2: {
    x: 131,
    y: 153,
    width: 116,
    height: 43,
    color: 0xc0392b, // Dark Red
    label: "Opp Win 2",
  },
  OPPONENT_WIN_INDICATOR_3: {
    x: 131,
    y: 202,
    width: 116,
    height: 43,
    color: 0xa93226, // Darker Red
    label: "Opp Win 3",
  },
  PLAYER_WIN_INDICATOR_1: {
    x: 1018,
    y: 468,
    width: 116,
    height: 43,
    color: 0x27ae60, // Bright Green
    label: "Player Win 1",
  },
  PLAYER_WIN_INDICATOR_2: {
    x: 1018,
    y: 517,
    width: 116,
    height: 43,
    color: 0x229954, // Dark Green
    label: "Player Win 2",
  },
  PLAYER_WIN_INDICATOR_3: {
    x: 1018,
    y: 566,
    width: 116,
    height: 43,
    color: 0x1e8449, // Darker Green
    label: "Player Win 3",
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
  },
  OPPONENT_HAND_2: {
    x: 448,
    y: 107,
    width: 158,
    height: 146,
    color: 0x8e44ad, // Dark Purple
    label: "Opp Hand 2",
  },
  OPPONENT_HAND_3: {
    x: 620,
    y: 107,
    width: 158,
    height: 146,
    color: 0x7d3c98, // Darker Purple
    label: "Opp Hand 3",
  },
  OPPONENT_HAND_4: {
    x: 795,
    y: 107,
    width: 158,
    height: 146,
    color: 0x6c3483, // Darkest Purple
    label: "Opp Hand 4",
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
  },
  PLAYER_HAND_2: {
    x: 490,
    y: 468,
    width: 158,
    height: 146,
    color: 0x16a085, // Dark Turquoise
    label: "Player Hand 2",
  },
  PLAYER_HAND_3: {
    x: 661,
    y: 468,
    width: 158,
    height: 146,
    color: 0x138d75, // Darker Turquoise
    label: "Player Hand 3",
  },
  PLAYER_HAND_4: {
    x: 833,
    y: 468,
    width: 158,
    height: 146,
    color: 0x117a65, // Darkest Turquoise
    label: "Player Hand 4",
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
  },
  OPPONENT_TRASH_PILE: {
    x: 965,
    y: 186,
    width: 96,
    height: 60,
    color: 0xe67e22, // Dark Yellow/Orange
    label: "Opp Trash",
  },

  PLAYER_TRASH_PILE: {
    x: 205,
    y: 470,
    width: 96,
    height: 60,
    color: 0x2ecc71, // Green
    label: "Player Trash",
  },
  PLAYER_DECK_PILE: {
    x: 205,
    y: 549, // Placeholder - to be measured
    width: 96,
    height: 60,
    color: 0x27ae60, // Dark Green
    label: "Player Deck",
  },
  // Deck & Trash count displays
  OPPONENT_TRASH_COUNT: {
    x: 1075,
    y: 199, // Swapped with deck count
    width: 63,
    height: 35,
    color: 0xd35400, // Dark Orange
    label: "Opp Trash Cnt",
  },
  OPPONENT_DECK_COUNT: {
    x: 1075, // Same x as trash count
    y: 120, // Swapped with trash count
    width: 63,
    height: 35,
    color: 0xe67e22, // Orange
    label: "Opp Deck Cnt",
  },
  PLAYER_TRASH_COUNT: {
    x: 129,
    y: 484, // Placeholder - to be measured
    width: 63,
    height: 35,
    color: 0x1abc9c, // Turquoise
    label: "Player Trash Cnt",
  },
  PLAYER_DECK_COUNT: {
    x: 129,
    y: 562, // Placeholder - to be measured
    width: 63,
    height: 35,
    color: 0x16a085, // Dark Turquoise
    label: "Player Deck Cnt",
  },
  // Turn indicators (vertical mirror)
  OPPONENT_TURN_INDICATOR: {
    x: 1162,
    y: 95,
    width: 84,
    height: 155,
    color: 0xe74c3c, // Red
    label: "Opp Turn",
  },
  PLAYER_TURN_INDICATOR: {
    x: 1162,
    y: 472,
    width: 84,
    height: 155,
    color: 0x3498db, // Blue
    label: "Player Turn",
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
  },
  OPPONENT_SUPPORT_SLOT: {
    x: 642,
    y: 283,
    width: 160,
    height: 145,
    color: 0x8e44ad, // Dark Purple
    label: "Opp Supp 1",
  },

  // Player Active Area - Elements that shift when support is revealed
  PLAYER_ACTIVE_DIGIMON_NAME: {
    x: 217,
    y: 266,
    width: 384,
    height: 20,
    color: 0x3498db, // Blue
    label: "Player Digi Name",
  },
  PLAYER_ACTIVE_DP_COUNT: {
    x: 168,
    y: 294,
    width: 63,
    height: 35,
    color: 0xe74c3c, // Red
    label: "Player DP",
  },
  PLAYER_ACTIVE_DP_PILE: {
    x: 162,
    y: 345,
    width: 75, // CardDimensions.stocked.width
    height: 70, // CardDimensions.stocked.height
    color: 0xf39c12, // Orange
    label: "Player DP Pile",
  },
  PLAYER_ACTIVE_DP_INDICATOR_1: {
    x: 168, // 171 - 3
    y: 425, // 427 - 2
    width: 14,
    height: 10,
    color: 0x1abc9c, // Turquoise
    label: "P DP 1",
  },
  PLAYER_ACTIVE_DP_INDICATOR_2: {
    x: 184, // 187 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 2",
  },
  PLAYER_ACTIVE_DP_INDICATOR_3: {
    x: 200, // 203 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 3",
  },
  PLAYER_ACTIVE_DP_INDICATOR_4: {
    x: 216, // 219 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 4",
  },
  PLAYER_ACTIVE_DP_INDICATOR_5: {
    x: 168, // 171 - 3
    y: 438, // 440 - 2
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 5",
  },
  PLAYER_ACTIVE_DP_INDICATOR_6: {
    x: 184, // 187 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 6",
  },
  PLAYER_ACTIVE_DP_INDICATOR_7: {
    x: 200, // 203 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 7",
  },
  PLAYER_ACTIVE_DP_INDICATOR_8: {
    x: 216, // 219 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 8",
  },
  PLAYER_ACTIVE_ATTACK_C: {
    x: 313, // 318 - 5
    y: 303, // 313 - 10
    width: 118,
    height: 33,
    color: 0xe74c3c, // Red
    label: "P Atk C",
  },
  PLAYER_ACTIVE_ATTACK_T: {
    x: 313,
    y: 345,
    width: 118,
    height: 33,
    color: 0xc0392b, // Dark Red
    label: "P Atk T",
  },
  PLAYER_ACTIVE_ATTACK_X: {
    x: 313,
    y: 386,
    width: 118,
    height: 33,
    color: 0xa93226, // Darker Red
    label: "P Atk X",
  },
  PLAYER_ACTIVE_X_EFFECT: {
    x: 247,
    y: 424,
    width: 186,
    height: 26,
    color: 0x9b59b6, // Purple
    label: "P X Effect",
  },
  PLAYER_ACTIVE_DIGIMON_CARD: {
    x: 441,
    y: 300,
    width: 170,
    height: 146,
    color: 0xf39c12, // Orange
    label: "P Digimon",
  },

  // Opponent Active Area - Elements that shift when support is revealed
  OPPONENT_ACTIVE_DIGIMON_NAME: {
    x: 663,
    y: 266,
    width: 384,
    height: 20,
    color: 0x2980b9, // Dark Blue
    label: "Opp Digi Name",
  },
  OPPONENT_ACTIVE_DP_COUNT: {
    x: 1035,
    y: 294,
    width: 63,
    height: 35,
    color: 0xc0392b, // Dark Red
    label: "Opp DP",
  },
  OPPONENT_ACTIVE_DP_PILE: {
    x: 1035,
    y: 345,
    width: 75,
    height: 70,
    color: 0xe67e22, // Dark Orange
    label: "Opp DP Pile",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_1: {
    x: 1041, // 1047 - 6
    y: 425, // 427 - 2
    width: 14,
    height: 10,
    color: 0x16a085, // Dark Turquoise
    label: "O DP 1",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_2: {
    x: 1057, // 1063 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 2",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_3: {
    x: 1073, // 1079 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 3",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_4: {
    x: 1089, // 1095 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 4",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_5: {
    x: 1041, // 1047 - 6
    y: 438, // 440 - 2
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 5",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_6: {
    x: 1057, // 1063 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 6",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_7: {
    x: 1073, // 1079 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 7",
  },
  OPPONENT_ACTIVE_DP_INDICATOR_8: {
    x: 1089, // 1095 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 8",
  },
  OPPONENT_ACTIVE_ATTACK_C: {
    x: 911, // 916 - 5
    y: 303, // 313 - 10
    width: 118,
    height: 33,
    color: 0x3498db, // Blue
    label: "O Atk C",
  },
  OPPONENT_ACTIVE_ATTACK_T: {
    x: 911,
    y: 345,
    width: 118,
    height: 33,
    color: 0x2980b9, // Dark Blue
    label: "O Atk T",
  },
  OPPONENT_ACTIVE_ATTACK_X: {
    x: 911,
    y: 386,
    width: 118,
    height: 33,
    color: 0x1f618d, // Darker Blue
    label: "O Atk X",
  },
  OPPONENT_ACTIVE_X_EFFECT: {
    x: 845,
    y: 424,
    width: 186,
    height: 26,
    color: 0x8e44ad, // Dark Purple
    label: "O X Effect",
  },
  OPPONENT_ACTIVE_DIGIMON_CARD: {
    x: 670, // Horizontal mirror: 1280 - 441 - 186 = 653
    y: 300,
    width: 170,
    height: 146,
    color: 0xe67e22, // Dark Orange
    label: "O Digimon",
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

  // Board state management
  private playerSupportVisible: boolean = false;
  private opponentSupportVisible: boolean = false;
  private isTransitioning: boolean = false;

  // Debug visualization (configured via config.ts)
  private zonesVisible: boolean = SHOW_DEBUG_BATTLE_BOARD_ZONES;

  // NEW ARCHITECTURE: Zone-based card tracking
  // Data layer - tracks which cards are in which zones
  private playerZones = {
    deck: [] as CardData[], // deck[0] = top card
    hand: [null, null, null, null] as (string | null)[], // Fixed 4 slots, stores cardId
    dp: [] as CardData[], // dp[0] = top card
    active: [null, null, null] as (string | null)[], // Fixed 3 slots, stores cardId
    trash: [] as CardData[], // trash[0] = top card
  };

  private opponentZones = {
    deck: [] as CardData[],
    hand: [null, null, null, null] as (string | null)[],
    dp: [] as CardData[],
    active: [null, null, null] as (string | null)[],
    trash: [] as CardData[],
  };

  // Visual layer - two-slot pile rendering (top + next card pre-rendered)
  private pileCards = {
    player: {
      deck: { top: null as Card | null, next: null as Card | null },
      dp: { top: null as Card | null, next: null as Card | null },
      trash: { top: null as Card | null, next: null as Card | null },
    },
    opponent: {
      deck: { top: null as Card | null, next: null as Card | null },
      dp: { top: null as Card | null, next: null as Card | null },
      trash: { top: null as Card | null, next: null as Card | null },
    },
  };

  // Visual layer - slot cards (hand, active)
  private slotCards: Map<string, Card> = new Map(); // key: "player-hand-0", value: Card object

  // Game state - Data (synced with Zustand)
  private infoTop: string = "Battle Arena";
  private infoBottom: string = "Press Ready to Start";
  private opponentInfo1: string = "Opponent";
  private opponentInfo2: string = "Deck: Unknown";
  private playerInfo1: string = "Player";
  private playerInfo2: string = "Deck: Starter Deck";
  private playerIsTurn: boolean = false;
  private opponentIsTurn: boolean = false;

  // Counts are now derived from zone arrays
  private get playerDeckCount(): number {
    return this.playerZones.deck.length;
  }
  private get opponentDeckCount(): number {
    return this.opponentZones.deck.length;
  }
  private get playerTrashCount(): number {
    return this.playerZones.trash.length;
  }
  private get opponentTrashCount(): number {
    return this.opponentZones.trash.length;
  }
  private get playerDPCount(): number {
    return this.playerZones.dp.length;
  }
  private get opponentDPCount(): number {
    return this.opponentZones.dp.length;
  }

  // Win counts (not derivable, still needed)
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
   * Initialize the battle board
   */
  private initializeBoard(): void {
    console.log("🎮 [BattleBoard] Initializing battle board...");

    // Draw background or load board image
    this.createBackground();

    // Render zone visualizations for debugging (only if enabled)
    if (this.zonesVisible) {
      this.renderZones();
    }

    // Create info text displays
    this.createInfoTexts();

    console.log("✅ [BattleBoard] Board initialized");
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

    // NEW: Deck array events (populate with Card data)
    BattleBoardEventBus.on("board:setPlayerDeck", (cards: CardData[]) => {
      this.playerZones.deck = cards;
      useBattleBoardStore.getState().setPlayerDeckCount(cards.length);
      this.updatePileVisuals("deck", "player"); // Render two-slot pile visual
      this.updateDeckCountText(); // Update deck count text with color
      console.log(`[BattleBoard] Player deck set: ${cards.length} cards`);
    });

    BattleBoardEventBus.on("board:setOpponentDeck", (cards: CardData[]) => {
      this.opponentZones.deck = cards;
      useBattleBoardStore.getState().setOpponentDeckCount(cards.length);
      this.updatePileVisuals("deck", "opponent"); // Render two-slot pile visual
      this.updateDeckCountText(); // Update deck count text with color
      console.log(`[BattleBoard] Opponent deck set: ${cards.length} cards`);
    });

    // Counter events (deprecated - counts are now derived from arrays)
    // Kept for backward compatibility with existing code
    BattleBoardEventBus.on("board:setPlayerDeckCount", (count) => {
      // Just update UI display, actual count comes from this.playerDeck.length
      useBattleBoardStore.getState().setPlayerDeckCount(count);
    });

    BattleBoardEventBus.on("board:setPlayerTrashCount", (count) => {
      useBattleBoardStore.getState().setPlayerTrashCount(count);
    });

    BattleBoardEventBus.on("board:setPlayerDPCount", (count) => {
      useBattleBoardStore.getState().setPlayerDPCount(count);
    });

    BattleBoardEventBus.on("board:setOpponentDeckCount", (count) => {
      useBattleBoardStore.getState().setOpponentDeckCount(count);
    });

    BattleBoardEventBus.on("board:setOpponentTrashCount", (count) => {
      useBattleBoardStore.getState().setOpponentTrashCount(count);
    });

    BattleBoardEventBus.on("board:setOpponentDPCount", (count) => {
      useBattleBoardStore.getState().setOpponentDPCount(count);
    });

    // Hand events (NEW ARCHITECTURE - mostly handled by drawCardToHand now)
    // These are kept for debug panel manual card placement
    BattleBoardEventBus.on("board:setPlayerHand", ({ index, cardId }) => {
      useBattleBoardStore.getState().setPlayerHand(index, cardId);
      console.log(`[BattleBoard] Player hand[${index}] = ${cardId}`);

      // Note: drawCardToHand() handles visual updates directly
      // This event is now primarily for store synchronization
    });

    BattleBoardEventBus.on("board:setOpponentHand", ({ index, cardId }) => {
      useBattleBoardStore.getState().setOpponentHand(index, cardId);
      console.log(`[BattleBoard] Opponent hand[${index}] = ${cardId}`);

      // Note: drawCardToHand() handles visual updates directly
      // This event is now primarily for store synchronization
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

    // Draw card events (debug/game logic)
    BattleBoardEventBus.on("board:drawPlayerCard", () => {
      this.drawCardToHand("player");
    });

    BattleBoardEventBus.on("board:drawOpponentCard", () => {
      this.drawCardToHand("opponent");
    });

    BattleBoardEventBus.on("board:reset", () => {
      useBattleBoardStore.getState().reset();
      this.resetBoard();
    });

    console.log("✅ [BattleBoard] EventBus listeners ready");
  }

  /**
   * Reset board to initial state (NEW ARCHITECTURE)
   */
  private resetBoard(): void {
    console.log("🔄 [BattleBoard] Resetting board...");

    // Clear all slot cards (hand, active)
    this.slotCards.forEach((card) => card.destroy());
    this.slotCards.clear();

    // Clear all pile visuals (deck, dp, trash) - two-slot system
    Object.values(this.pileCards.player).forEach((pile) => {
      if (pile.top) pile.top.destroy();
      if (pile.next) pile.next.destroy();
      pile.top = null;
      pile.next = null;
    });
    Object.values(this.pileCards.opponent).forEach((pile) => {
      if (pile.top) pile.top.destroy();
      if (pile.next) pile.next.destroy();
      pile.top = null;
      pile.next = null;
    });

    // Clear zone data
    this.playerZones.deck = [];
    this.playerZones.hand = [null, null, null, null];
    this.playerZones.dp = [];
    this.playerZones.active = [null, null, null];
    this.playerZones.trash = [];

    this.opponentZones.deck = [];
    this.opponentZones.hand = [null, null, null, null];
    this.opponentZones.dp = [];
    this.opponentZones.active = [null, null, null];
    this.opponentZones.trash = [];

    // Reset state
    this.infoTop = "Battle Arena";
    this.infoBottom = "Press Ready to Start";
    this.opponentInfo1 = "Opponent";
    this.opponentInfo2 = "Deck: Unknown";
    this.playerInfo1 = "Player";
    this.playerInfo2 = "Deck: Starter Deck";
    this.playerIsTurn = false;
    this.opponentIsTurn = false;
    this.playerWinCount = 0;
    this.opponentWinCount = 0;

    // Reset support visibility to false
    this.setPlayerSupportVisible(false);
    this.setOpponentSupportVisible(false);

    // Update deck count text (will show 0 in red)
    this.updateDeckCountText();

    console.log("✅ [BattleBoard] Board reset complete");
  }

  /**
   * Draw a card from deck to hand (NEW ARCHITECTURE with two-slot pile system)
   * Animates card moving from deck pile to hand with smooth pile transitions
   * @param player - "player" or "opponent"
   */
  private drawCardToHand(player: "player" | "opponent"): void {
    console.log(`🎯 [BattleBoard] drawCardToHand() called for ${player}`);

    const zones = player === "player" ? this.playerZones : this.opponentZones;
    const pileSlots = this.pileCards[player].deck;

    console.log(`🎯 [BattleBoard] Deck has ${zones.deck.length} cards, pile has top: ${!!pileSlots.top}, next: ${!!pileSlots.next}`);

    // Check if deck has cards
    if (zones.deck.length === 0) {
      console.log(`[BattleBoard] ${player} deck is empty, cannot draw`);
      return;
    }

    // Find first empty hand slot (indices 0-3)
    const emptySlot = zones.hand.findIndex((slot) => slot === null);
    if (emptySlot === -1) {
      console.log(`[BattleBoard] ${player} hand is full, cannot draw`);
      return;
    }

    // Get top card from deck
    const topCardData = zones.deck[0]!;
    const topCard = pileSlots.top;

    if (!topCard) {
      console.log(`[BattleBoard] ${player} deck pile visual not found`);
      return;
    }

    console.log(
      `[BattleBoard] ${player} draws ${topCardData.name} (${topCardData.number}) to hand slot ${emptySlot}`
    );

    // Get target hand zone position
    const handZoneKey =
      player === "player"
        ? (`PLAYER_HAND_${emptySlot + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${emptySlot + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    topCard.setDepth(200); // Above everything during animation

    // Debug: Check card state before flip
    console.log(`[BattleBoard] About to flip card:`, {
      cardId: topCardData.number,
      rotation: topCard.angle,
      displayState: topCard.getDisplayState(),
      isFaceUp: topCard.isFaceUpState(),
      isTweening: this.scene.tweens.isTweening(topCard)
    });

    // STEP 1: Just flip in place to test
    topCard.flip();

    console.log(`[BattleBoard] flip() called, checking if tween started...`);

    // TODO: Uncomment when flip works correctly
    // // STEP 2: Change to normal state after flip
    // this.scene.time.delayedCall(300, () => {
    //   topCard.setDisplayState("normal", false);
    // });

    // // STEP 3: Move to hand after state change
    // this.scene.time.delayedCall(300, () => {
    //   this.scene.tweens.add({
    //     targets: topCard,
    //     x: targetX,
    //     y: targetY,
    //     duration: 400,
    //     ease: "Power2",
    //     onComplete: () => {
    //       // Animation complete
    //       topCard.setDepth(100); // Normal hand depth

    //       // Update hand zone data
    //       zones.hand[emptySlot] = topCardData.number;

    //       // Add to slotCards Map for tracking
    //       const slotKey = `${player}-hand-${emptySlot}`;
    //       this.slotCards.set(slotKey, topCard);

    //       // Promote next card to top (next is already visible - no gap!)
    //       this.promoteNextToTop(player, "deck");

    //       console.log(
    //         `[BattleBoard] Card ${topCardData.number} placed in ${player} hand slot ${emptySlot}`
    //       );
    //     },
    //   });
    // });

    // TEMPORARY: Manually complete the draw for testing
    this.scene.time.delayedCall(700, () => { // 300ms shrink + 300ms expand + 100ms buffer
      // Update hand zone data
      zones.hand[emptySlot] = topCardData.number;

      // Add to slotCards Map for tracking
      const slotKey = `${player}-hand-${emptySlot}`;
      this.slotCards.set(slotKey, topCard);

      // DON'T call promoteNextToTop yet - it destroys/recreates cards!
      // this.promoteNextToTop(player, "deck");

      console.log(
        `[BattleBoard] Card ${topCardData.number} flipped in place (NOT promoting next card yet to avoid destroying the flipping card)`
      );
    });

    // Remove from deck data immediately (before animation completes)
    zones.deck.shift();

    // Update deck count display
    this.updateDeckCountText();
  }

  /**
   * Create a hand card at the specified position
   * @param player - "player" or "opponent"
   * @param index - Hand slot index (0-3)
   * @param cardId - Card ID to display
   */
  private createHandCard(
    player: "player" | "opponent",
    index: number,
    cardId: string
  ): void {
    // Get the hand zone for this position
    const handZoneKey =
      player === "player"
        ? (`PLAYER_HAND_${index + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${index + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];

    // Calculate center position
    const centerX = handZone.x + handZone.width / 2;
    const centerY = handZone.y + handZone.height / 2;

    // Get card data
    const cardDataObj = this.getCardFromDeck(cardId);
    if (!cardDataObj) {
      console.warn(
        `[BattleBoard] Card ${cardId} not found in any deck for ${player}`
      );
      return;
    }

    // Create the card
    const card = new Card(this.scene, centerX, centerY);
    card.setCardData(cardDataObj);
    card.setDisplayState("normal", false);
    card.showFaceUp();
    card.setDepth(100);

    // Add to container and store in hand map
    this.add(card);
    if (player === "player") {
      this.playerHandCards.set(index, card);
    } else {
      this.opponentHandCards.set(index, card);
    }

    console.log(
      `[BattleBoard] Created ${player} hand card at slot ${index}: ${cardDataObj.name}`
    );
  }

  /**
   * Get card data by ID from player/opponent decks, trash, or DP piles
   * @param cardId - Card number/ID to find
   * @returns CardData object or null if not found
   */
  private getCardFromDeck(cardId: string): CardData | null {
    // Search in all decks and piles
    const allCards = [
      ...this.playerZones.deck,
      ...this.opponentZones.deck,
      ...this.playerZones.trash,
      ...this.opponentZones.trash,
      ...this.playerZones.dp,
      ...this.opponentZones.dp,
    ];

    return allCards.find((card) => card.number === cardId) || null;
  }

  /**
   * Update pile visuals using two-slot rendering (top + next)
   * This ensures smooth transitions with no visual gaps
   * @param zone - Which pile zone to update
   * @param owner - Player or opponent
   */
  private updatePileVisuals(
    zone: "deck" | "dp" | "trash",
    owner: "player" | "opponent"
  ): void {
    const zones = owner === "player" ? this.playerZones : this.opponentZones;
    const pile = zones[zone];
    const pileSlots = this.pileCards[owner][zone];

    // Get zone position
    const zoneKey =
      owner === "player"
        ? zone === "deck"
          ? "PLAYER_DECK_PILE"
          : zone === "dp"
          ? "PLAYER_DP_PILE"
          : "PLAYER_TRASH_PILE"
        : zone === "deck"
        ? "OPPONENT_DECK_PILE"
        : zone === "dp"
        ? "OPPONENT_DP_PILE"
        : "OPPONENT_TRASH_PILE";
    const zoneData = UI_ZONES[zoneKey as keyof typeof UI_ZONES];
    const centerX = zoneData.x + zoneData.width / 2;
    const centerY = zoneData.y + zoneData.height / 2;

    // SLOT 1: Top card (pile[0])
    if (pile.length > 0) {
      const topCardData = pile[0];
      const topCardId = topCardData.number;

      // Check if top card needs to be created/updated
      const needsUpdate =
        !pileSlots.top ||
        !(pileSlots.top as any).cardId ||
        (pileSlots.top as any).cardId !== topCardId;

      if (needsUpdate) {
        // Destroy old top if exists
        if (pileSlots.top) {
          pileSlots.top.destroy();
        }

        // Create new top card
        const topCard = new Card(this.scene, centerX, centerY);
        topCard.setCardData(topCardData);
        topCard.setDisplayState("pilled", false);
        topCard.showFaceDown();
        topCard.setDepth(50); // Top layer
        (topCard as any).cardId = topCardId; // Store ID for tracking

        this.add(topCard);
        pileSlots.top = topCard;
      }
    } else {
      // Pile empty - clear top
      if (pileSlots.top) {
        pileSlots.top.destroy();
        pileSlots.top = null;
      }
    }

    // SLOT 2: Next card (pile[1]) - pre-rendered behind top
    if (pile.length > 1) {
      const nextCardData = pile[1];
      const nextCardId = nextCardData.number;

      // Check if next card needs to be created/updated
      const needsUpdate =
        !pileSlots.next ||
        !(pileSlots.next as any).cardId ||
        (pileSlots.next as any).cardId !== nextCardId;

      if (needsUpdate) {
        // Destroy old next if exists
        if (pileSlots.next) {
          pileSlots.next.destroy();
        }

        // Create new next card (same position, behind top)
        const nextCard = new Card(this.scene, centerX, centerY);
        nextCard.setCardData(nextCardData);
        nextCard.setDisplayState("pilled", false);
        nextCard.showFaceDown();
        nextCard.setDepth(49); // Behind top card
        (nextCard as any).cardId = nextCardId; // Store ID for tracking

        this.add(nextCard);
        pileSlots.next = nextCard;
      }
    } else {
      // No next card - clear slot
      if (pileSlots.next) {
        pileSlots.next.destroy();
        pileSlots.next = null;
      }
    }
  }

  /**
   * Promote "next" card to "top" position after top card moves away
   * Called after top card has animated away but before destroying its reference
   * @param owner - Player or opponent
   * @param zone - Which pile zone
   */
  private promoteNextToTop(
    owner: "player" | "opponent",
    zone: "deck" | "dp" | "trash"
  ): void {
    const pileSlots = this.pileCards[owner][zone];

    // Old top is gone (moved to hand/active/etc)
    // We don't destroy it - it's now being used elsewhere
    pileSlots.top = null;

    // Promote next to top
    if (pileSlots.next) {
      pileSlots.top = pileSlots.next;
      pileSlots.top.setDepth(50); // Bring to front
      pileSlots.next = null;
    }

    // New "next" will be rendered by updatePileVisuals()
    this.updatePileVisuals(zone, owner);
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

    console.log("✅ [BattleBoard] Info texts created");
  }

  /**
   * Update deck count text with color coding
   * Color: >10 white, <10 yellow, 0 red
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
  }

  /**
   * Set zone visibility (for debug purposes)
   * @param visible - Whether to show zones and labels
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
    } else {
      // Hide zone graphics
      if (this.zoneGraphics) {
        this.zoneGraphics.setVisible(false);
      }

      // Hide zone labels
      this.zoneLabels.forEach((label) => {
        label.setVisible(false);
      });
    }

    console.log(`🎨 [BattleBoard] Zone visibility: ${visible ? "ON" : "OFF"}`);
  }

  /**
   * Render deck pile visuals
   * Creates face-down Card objects in deck pile zones when decks contain cards
   */
  private renderDeckPiles(): void {
    console.log("🎴 [BattleBoard] Rendering deck piles...");

    // Player Deck Pile
    if (this.playerDeck.length > 0) {
      // Create card if it doesn't exist
      if (!this.playerDeckPileCard) {
        const zone = UI_ZONES.PLAYER_DECK_PILE;

        // Calculate center position of zone
        const centerX = zone.x + zone.width / 2;
        const centerY = zone.y + zone.height / 2;

        // Create a Card object (face down by default)
        const card = new Card(this.scene, centerX, centerY);

        // Set to pilled display state (60x96, rotated -90°)
        card.setDisplayState("pilled", false);

        // Ensure it's face down
        card.showFaceDown();

        // Set depth
        card.setDepth(50);

        this.playerDeckPileCard = card;
        this.add(card);

        console.log(
          `✅ [BattleBoard] Player deck pile card created at (${centerX}, ${centerY}) - ${this.playerDeck.length} cards in deck`
        );
      }
    } else {
      // Destroy card if deck is empty
      if (this.playerDeckPileCard) {
        this.playerDeckPileCard.destroy();
        this.playerDeckPileCard = null;
        console.log(
          "🗑️ [BattleBoard] Player deck pile card removed (deck empty)"
        );
      }
    }

    // Opponent Deck Pile
    if (this.opponentDeck.length > 0) {
      // Create card if it doesn't exist
      if (!this.opponentDeckPileCard) {
        const zone = UI_ZONES.OPPONENT_DECK_PILE;

        // Calculate center position of zone
        const centerX = zone.x + zone.width / 2;
        const centerY = zone.y + zone.height / 2;

        // Create a Card object (face down by default)
        const card = new Card(this.scene, centerX, centerY);

        // Set to pilled display state (60x96, rotated -90°)
        card.setDisplayState("pilled", false);

        // Ensure it's face down
        card.showFaceDown();

        // Set depth
        card.setDepth(50);

        this.opponentDeckPileCard = card;
        this.add(card);

        console.log(
          `✅ [BattleBoard] Opponent deck pile card created at (${centerX}, ${centerY}) - ${this.opponentDeck.length} cards in deck`
        );
      }
    } else {
      // Destroy card if deck is empty
      if (this.opponentDeckPileCard) {
        this.opponentDeckPileCard.destroy();
        this.opponentDeckPileCard = null;
        console.log(
          "🗑️ [BattleBoard] Opponent deck pile card removed (deck empty)"
        );
      }
    }

    console.log("✨ [BattleBoard] Deck piles rendering complete");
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

    super.destroy(fromScene);
  }
}
