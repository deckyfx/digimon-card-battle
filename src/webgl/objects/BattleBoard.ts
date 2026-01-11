import Phaser from "phaser";

/**
 * Board state types
 */
export type BoardState =
  | "normal"
  | "p1-support"
  | "p2-support"
  | "both-support";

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
    y: 120,
    width: 63,
    height: 35,
    color: 0xd35400, // Dark Orange
    label: "Opp Trash Cnt",
  },
  OPPONENT_DECK_COUNT: {
    x: 1075, // Same x as trash count
    y: 199,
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
  PLAYER_SUPPORT_SLOT_1: {
    x: 473,
    y: 320,
    width: 158, // CardDimensions.normal.width
    height: 146, // From bounding box
    color: 0x9b59b6, // Purple
    label: "Player Supp 1",
  },
  OPPONENT_SUPPORT_SLOT_1: {
    x: 642,
    y: 283,
    width: 160,
    height: 145,
    color: 0x8e44ad, // Dark Purple
    label: "Opp Supp 1",
  },

  // Digimon name zones (horizontal mirror)
  PLAYER_DIGIMON_NAME: {
    x: 217,
    y: 266,
    width: 384,
    height: 20,
    color: 0x3498db, // Blue
    label: "Player Digi Name",
  },
  OPPONENT_DIGIMON_NAME: {
    x: 663,
    y: 266,
    width: 384,
    height: 20,
    color: 0x2980b9, // Dark Blue
    label: "Opp Digi Name",
  },
  // DP count zones (horizontal mirror)
  PLAYER_DP_COUNT: {
    x: 168,
    y: 294,
    width: 63,
    height: 35,
    color: 0xe74c3c, // Red
    label: "Player DP",
  },
  OPPONENT_DP_COUNT: {
    x: 1035,
    y: 294,
    width: 63,
    height: 35,
    color: 0xc0392b, // Dark Red
    label: "Opp DP",
  },
  // DP pile zones (stocked card size: 75x70, horizontal mirror)
  PLAYER_DP_PILE: {
    x: 162,
    y: 345,
    width: 75, // CardDimensions.stocked.width
    height: 70, // CardDimensions.stocked.height
    color: 0xf39c12, // Orange
    label: "Player DP Pile",
  },
  OPPONENT_DP_PILE: {
    x: 1035,
    y: 345,
    width: 75,
    height: 70,
    color: 0xe67e22, // Dark Orange
    label: "Opp DP Pile",
  },
  // DP indicator zones (8 squares in 4x2 grid, horizontal mirror)
  // Bounding box: x=168, y=425, width=62, height=23 (shifted -3, -2)
  // Calculated: box_width=14, box_height=10, h_gap=2, v_gap=3
  // Row 1 (top): Indicators 1-4
  PLAYER_DP_INDICATOR_1: {
    x: 168, // 171 - 3
    y: 425, // 427 - 2
    width: 14,
    height: 10,
    color: 0x1abc9c, // Turquoise
    label: "P DP 1",
  },
  PLAYER_DP_INDICATOR_2: {
    x: 184, // 187 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 2",
  },
  PLAYER_DP_INDICATOR_3: {
    x: 200, // 203 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 3",
  },
  PLAYER_DP_INDICATOR_4: {
    x: 216, // 219 - 3
    y: 425,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 4",
  },
  // Row 2 (bottom): Indicators 5-8
  PLAYER_DP_INDICATOR_5: {
    x: 168, // 171 - 3
    y: 438, // 440 - 2
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 5",
  },
  PLAYER_DP_INDICATOR_6: {
    x: 184, // 187 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 6",
  },
  PLAYER_DP_INDICATOR_7: {
    x: 200, // 203 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 7",
  },
  PLAYER_DP_INDICATOR_8: {
    x: 216, // 219 - 3
    y: 438,
    width: 14,
    height: 10,
    color: 0x1abc9c,
    label: "P DP 8",
  },
  // Opponent DP indicators (horizontally mirrored, shifted -6, -2)
  OPPONENT_DP_INDICATOR_1: {
    x: 1041, // 1047 - 6
    y: 425, // 427 - 2
    width: 14,
    height: 10,
    color: 0x16a085, // Dark Turquoise
    label: "O DP 1",
  },
  OPPONENT_DP_INDICATOR_2: {
    x: 1057, // 1063 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 2",
  },
  OPPONENT_DP_INDICATOR_3: {
    x: 1073, // 1079 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 3",
  },
  OPPONENT_DP_INDICATOR_4: {
    x: 1089, // 1095 - 6
    y: 425,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 4",
  },
  OPPONENT_DP_INDICATOR_5: {
    x: 1041, // 1047 - 6
    y: 438, // 440 - 2
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 5",
  },
  OPPONENT_DP_INDICATOR_6: {
    x: 1057, // 1063 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 6",
  },
  OPPONENT_DP_INDICATOR_7: {
    x: 1073, // 1079 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 7",
  },
  OPPONENT_DP_INDICATOR_8: {
    x: 1089, // 1095 - 6
    y: 438,
    width: 14,
    height: 10,
    color: 0x16a085,
    label: "O DP 8",
  },
  // Digimon attack zones (C, T, X stacked vertically, horizontal mirror)
  PLAYER_ATTACK_C: {
    x: 313, // 318 - 5
    y: 303, // 313 - 10
    width: 118,
    height: 33,
    color: 0xe74c3c, // Red
    label: "P Atk C",
  },
  PLAYER_ATTACK_T: {
    x: 313,
    y: 345,
    width: 118,
    height: 33,
    color: 0xc0392b, // Dark Red
    label: "P Atk T",
  },
  PLAYER_ATTACK_X: {
    x: 313,
    y: 386,
    width: 118,
    height: 33,
    color: 0xa93226, // Darker Red
    label: "P Atk X",
  },
  OPPONENT_ATTACK_C: {
    x: 911, // 916 - 5
    y: 303, // 313 - 10
    width: 118,
    height: 33,
    color: 0x3498db, // Blue
    label: "O Atk C",
  },
  OPPONENT_ATTACK_T: {
    x: 911,
    y: 345,
    width: 118,
    height: 33,
    color: 0x2980b9, // Dark Blue
    label: "O Atk T",
  },
  OPPONENT_ATTACK_X: {
    x: 911,
    y: 386,
    width: 118,
    height: 33,
    color: 0x1f618d, // Darker Blue
    label: "O Atk X",
  },
  // X Effect zones (horizontal mirror)
  PLAYER_X_EFFECT: {
    x: 247,
    y: 424,
    width: 186,
    height: 26,
    color: 0x9b59b6, // Purple
    label: "P X Effect",
  },
  OPPONENT_X_EFFECT: {
    x: 845,
    y: 424,
    width: 186,
    height: 26,
    color: 0x8e44ad, // Dark Purple
    label: "O X Effect",
  },
  // Digimon card zones (normal card size with extra space for stacking up to 3 cards)
  // Base card: 160x145, Zone: 186x167 (extra width/height for stacked visual effect)
  PLAYER_DIGIMON_CARD: {
    x: 441,
    y: 300,
    width: 170,
    height: 146,
    color: 0xf39c12, // Orange
    label: "P Digimon",
  },
  OPPONENT_DIGIMON_CARD: {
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
  private readonly SLIDE_DISTANCE = 163; // Distance to slide active areas when revealing support

  // Visual elements - Layered rendering (5 layers)
  private layer0?: Phaser.GameObjects.Image; // Base background
  private layer1?: Phaser.GameObjects.Image; // Mask for P1 area
  private layer2?: Phaser.GameObjects.Image; // Mask for P2 area
  private layer3?: Phaser.GameObjects.Image; // P1 active area
  private layer4?: Phaser.GameObjects.Image; // P2 active area
  private boardGraphics?: Phaser.GameObjects.Graphics;
  private zoneGraphics?: Phaser.GameObjects.Graphics; // Debug zone visualization
  private zoneLabels: Phaser.GameObjects.Text[] = []; // Zone label text objects

  // Board state management
  private currentState: BoardState = "normal";
  private isTransitioning: boolean = false;

  constructor(scene: Phaser.Scene, x: number = 0, y: number = 0) {
    super(scene, x, y);

    this.initializeBoard();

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

    // Render zone visualizations for debugging
    this.renderZones();

    // TODO: Add player areas
    // TODO: Add active areas
    // TODO: Add UI overlays

    console.log("✅ [BattleBoard] Board initialized");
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
    // Create graphics for zone visualization
    this.zoneGraphics = this.scene.add.graphics();
    this.zoneGraphics.setDepth(100); // Above all board layers

    // Render each zone
    Object.entries(UI_ZONES).forEach(([key, zone]) => {
      if (zone.width > 0 && zone.height > 0) {
        // Check if this is a support zone
        const isSupportZone = key.includes("SUPPORT_SLOT");

        // Only render support zones when support is revealed (not in normal state)
        const shouldRender = !isSupportZone || this.currentState !== "normal";

        if (!shouldRender) return;

        // Draw filled rectangle with semi-transparent color
        this.zoneGraphics!.fillStyle(zone.color, 0.3);
        this.zoneGraphics!.fillRect(zone.x, zone.y, zone.width, zone.height);

        // Draw border
        this.zoneGraphics!.lineStyle(2, zone.color, 1);
        this.zoneGraphics!.strokeRect(zone.x, zone.y, zone.width, zone.height);

        // Add label text (skip for small DP indicator boxes)
        const isDPIndicator = key.includes("DP_INDICATOR");
        if (!isDPIndicator) {
          const labelText = this.scene.add.text(
            zone.x + 5,
            zone.y + 5,
            zone.label,
            {
              fontSize: "12px",
              fontFamily: "Arial",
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
   * Get current board state
   */
  public getState(): BoardState {
    return this.currentState;
  }

  /**
   * Set board state with animated transition
   * @param newState - Target board state
   * @param duration - Animation duration in ms (default: 400)
   */
  public setBoardState(newState: BoardState, duration: number = 400): void {
    if (this.currentState === newState || this.isTransitioning) {
      console.log(
        `⚠️ [BattleBoard] Already in ${newState} state or transitioning`
      );
      return;
    }

    console.log(
      `🎬 [BattleBoard] Transitioning: ${this.currentState} → ${newState}`
    );
    this.isTransitioning = true;

    // Execute transition based on target state
    switch (newState) {
      case "normal":
        this.transitionToNormal(duration);
        break;
      case "p1-support":
        this.transitionToP1Support(duration);
        break;
      case "p2-support":
        this.transitionToP2Support(duration);
        break;
      case "both-support":
        this.transitionToBothSupport(duration);
        break;
    }

    this.currentState = newState;
  }

  /**
   * Transition to normal state
   * - Both masks (Layer 1 & 2) hidden (alpha=0) - support collapsed
   * - Both active areas (Layer 3 & 4) at default positions (x=0)
   */
  private transitionToNormal(duration: number): void {
    console.log("🔄 [BattleBoard] Transitioning to NORMAL state");

    if (this.layer1) {
      // Show P1 mask (support collapsed)
      this.scene.tweens.add({
        targets: this.layer1,
        alpha: 1,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer2) {
      // Show P2 mask (support collapsed)
      this.scene.tweens.add({
        targets: this.layer2,
        alpha: 1,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer3) {
      // Slide Layer 3 (P1 active) back to default position
      this.scene.tweens.add({
        targets: this.layer3,
        x: 0,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer4) {
      // Slide Layer 4 (P2 active) back to default position
      this.scene.tweens.add({
        targets: this.layer4,
        x: 0,
        duration: duration,
        ease: "Power2",
        onComplete: () => {
          this.isTransitioning = false;
          console.log(
            "✅ [BattleBoard] NORMAL state active (support collapsed)"
          );
        },
      });
    }
  }

  /**
   * Transition to P1 support state
   * - P1 Mask (Layer 1) fades in (alpha=1) - P1 support revealed
   * - P2 Mask (Layer 2) stays hidden (alpha=0) - P2 support collapsed
   * - Layer 3 (P1 active) slides left -100px (reveals P1 support slots)
   */
  private transitionToP1Support(duration: number): void {
    console.log("🔄 [BattleBoard] Transitioning to P1-SUPPORT state");

    if (this.layer1) {
      // Hide P1 mask (P1 support revealed)
      this.scene.tweens.add({
        targets: this.layer1,
        alpha: 0,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer2) {
      // Ensure P2 mask is shown (P2 support collapsed)
      this.scene.tweens.add({
        targets: this.layer2,
        alpha: 1,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer3) {
      // Slide Layer 3 (P1 active) left
      this.scene.tweens.add({
        targets: this.layer3,
        x: -this.SLIDE_DISTANCE,
        duration: duration,
        ease: "Power2",
        onComplete: () => {
          this.isTransitioning = false;
          console.log(
            "✅ [BattleBoard] P1-SUPPORT state active (P1 support revealed)"
          );
        },
      });
    }
  }

  /**
   * Transition to P2 support state
   * - P1 Mask (Layer 1) stays hidden (alpha=0) - P1 support collapsed
   * - P2 Mask (Layer 2) fades in (alpha=1) - P2 support revealed
   * - Layer 4 (P2 active) slides right +100px (reveals P2 support slots)
   */
  private transitionToP2Support(duration: number): void {
    console.log("🔄 [BattleBoard] Transitioning to P2-SUPPORT state");

    if (this.layer1) {
      // Ensure P1 mask is shown (P1 support collapsed)
      this.scene.tweens.add({
        targets: this.layer1,
        alpha: 1,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer2) {
      // Hide P2 mask (P2 support revealed)
      this.scene.tweens.add({
        targets: this.layer2,
        alpha: 0,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer3) {
      // Ensure Layer 3 (P1 active) is at x=0
      this.scene.tweens.add({
        targets: this.layer3,
        x: 0,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer4) {
      // Slide Layer 4 (P2 active) right
      this.scene.tweens.add({
        targets: this.layer4,
        x: this.SLIDE_DISTANCE,
        duration: duration,
        ease: "Power2",
        onComplete: () => {
          this.isTransitioning = false;
          console.log(
            "✅ [BattleBoard] P2-SUPPORT state active (P2 support revealed)"
          );
        },
      });
    }
  }

  /**
   * Transition to both supports revealed state
   * - Both masks (Layer 1 & 2) visible (alpha=1) - both supports revealed
   * - Layer 3 (P1 active) slides left -100px
   * - Layer 4 (P2 active) slides right +100px
   */
  private transitionToBothSupport(duration: number): void {
    console.log("🔄 [BattleBoard] Transitioning to BOTH-SUPPORT state");

    if (this.layer1) {
      // Hide P1 mask (P1 support revealed)
      this.scene.tweens.add({
        targets: this.layer1,
        alpha: 0,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer2) {
      // Hide P2 mask (P2 support revealed)
      this.scene.tweens.add({
        targets: this.layer2,
        alpha: 0,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer3) {
      // Slide Layer 3 (P1 active) left
      this.scene.tweens.add({
        targets: this.layer3,
        x: -this.SLIDE_DISTANCE,
        duration: duration,
        ease: "Power2",
      });
    }

    if (this.layer4) {
      // Slide Layer 4 (P2 active) right
      this.scene.tweens.add({
        targets: this.layer4,
        x: this.SLIDE_DISTANCE,
        duration: duration,
        ease: "Power2",
        onComplete: () => {
          this.isTransitioning = false;
          console.log(
            "✅ [BattleBoard] BOTH-SUPPORT state active (both supports revealed)"
          );
        },
      });
    }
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

    super.destroy(fromScene);
  }
}
