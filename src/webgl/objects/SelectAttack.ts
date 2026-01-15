import Phaser from "phaser";
import { SelectAttackEventBus } from "../eventBuses/SelectAttackEventBus";
import { useSelectAttackStore } from "../store/selectAttackStore";
import type { Card } from "../loaders/cardData";
import { FONTS } from "../loaders/fontAssets";

/**
 * SelectAttack - Attack selection display panel
 *
 * Features:
 * - Displays attack options for player/opponent
 * - Zone plotting for layout design
 * - Relative coordinate system for nested objects
 */

/**
 * SelectAttack Zone Definitions
 * All coordinates are relative to SelectAttack position (0, 0 = top-left of SelectAttack)
 */
export const SELECTATTACK_ZONES = {
  DIGIMON_NAME: {
    x: 12,
    y: 10,
    width: 574,
    height: 48,
    color: 0x3498db, // Blue
    label: "Digimon Name",
  },
  DIGIMON_HP: {
    x: 614,
    y: 15,
    width: 148,
    height: 42,
    color: 0xe74c3c, // Red
    label: "Digimon HP",
  },
  DIGIMON_SPECIALITY: {
    x: 792,
    y: 14,
    width: 53,
    height: 46,
    color: 0x9b59b6, // Purple
    label: "Digimon Speciality",
  },
  DIGIMON_RANK: {
    x: 874,
    y: 14,
    width: 55,
    height: 44,
    color: 0xf39c12, // Orange
    label: "Digimon Rank",
  },
  CIRCLE_ATTACK: {
    x: 171,
    y: 68,
    width: 576,
    height: 51,
    color: 0x1abc9c, // Teal
    label: "Circle Attack",
  },
  CIRCLE_POWER: {
    x: 772,
    y: 68,
    width: 149,
    height: 51,
    color: 0x16a085, // Dark Teal
    label: "Circle Power",
  },
  TRIANGLE_ATTACK: {
    x: 171,
    y: 127, // 68 + 51 + 8
    width: 576,
    height: 51,
    color: 0x27ae60, // Green
    label: "Triangle Attack",
  },
  TRIANGLE_POWER: {
    x: 772,
    y: 127, // 68 + 51 + 8
    width: 149,
    height: 51,
    color: 0x229954, // Dark Green
    label: "Triangle Power",
  },
  CROSS_ATTACK: {
    x: 171,
    y: 186, // 127 + 51 + 8
    width: 576,
    height: 51,
    color: 0xe67e22, // Dark Orange
    label: "Cross Attack",
  },
  CROSS_POWER: {
    x: 772,
    y: 186, // 127 + 51 + 8
    width: 149,
    height: 51,
    color: 0xd35400, // Darker Orange
    label: "Cross Power",
  },
  CROSS_EFFECT: {
    x: 345,
    y: 245,
    width: 350,
    height: 51,
    color: 0xc0392b, // Dark Red
    label: "Cross Effect",
  },
  EXTRA_ICON: {
    x: 717,
    y: 242,
    width: 57,
    height: 54,
    color: 0x8e44ad, // Dark Purple
    label: "Extra Icon",
  },
  TURN_INDICATOR: {
    x: 809,
    y: 241,
    width: 108,
    height: 58,
    color: 0xf1c40f, // Yellow
    label: "Turn Indicator",
  },
} as const;

export class SelectAttack extends Phaser.GameObjects.Container {
  // Position constants (matches CardInfo for consistent UI layout)
  public static readonly TOP_POSITION = { x: 135, y: 50 };
  public static readonly BOTTOM_POSITION = { x: 135, y: 390 };

  // Dimensions (determined from loaded image)
  private selectAttackWidth: number = 0;
  private selectAttackHeight: number = 0;

  // Zone plotting helpers (for debugging - relative to SelectAttack position)
  private zonePlottingGraphics?: Phaser.GameObjects.Graphics;
  private isDraggingZone: boolean = false;
  private zoneDragStartX: number = 0;
  private zoneDragStartY: number = 0;

  // Zone rendering (for visual zone display)
  private zoneGraphics?: Phaser.GameObjects.Graphics;
  private zoneLabels: Phaser.GameObjects.Text[] = [];

  // Background image
  private backgroundImage?: Phaser.GameObjects.Image;

  // Card data
  private currentCardData?: Card;
  private currentHP?: number; // Current HP (can differ from card.hp)
  private turnIndicator?: "1st" | "2nd"; // Turn indicator state
  private selectedAttack?: "circle" | "triangle" | "cross"; // Selected attack

  // Card data text/image objects
  private cardDataTexts: Map<
    string,
    Phaser.GameObjects.Text | Phaser.GameObjects.Image
  > = new Map();
  private cardImage?: Phaser.GameObjects.Image;

  // Attack interactive zones
  private attackZones: Map<"circle" | "triangle" | "cross", Phaser.GameObjects.Zone> = new Map();

  // Locked overlay
  private lockedOverlay?: Phaser.GameObjects.Container;

  // Owner identifier (determines which events to listen to)
  private owner: "opponent" | "player";

  /**
   * Create SelectAttack object
   * @param scene - Phaser scene
   * @param x - X position
   * @param y - Y position
   * @param owner - Panel owner ("opponent" or "player")
   */
  constructor(scene: Phaser.Scene, x: number, y: number, owner: "opponent" | "player") {
    super(scene, x, y);
    this.owner = owner;

    // Set depth to render above BattleBoard and all cards
    this.setDepth(1000);

    // Add to scene
    scene.add.existing(this);

    // Create background
    this.createBackground();

    // Setup event bus listeners
    this.setupEventBusListeners();

    // Initialize zones based on initial state
    const initialZonesVisible = useSelectAttackStore.getState().zonesVisible;
    if (initialZonesVisible) {
      this.enableZonePlotting();
      this.renderZones();
    }

    console.log(
      `⚔️ [SelectAttack-${this.owner}] Created at (${x}, ${y}) with size ${this.selectAttackWidth}x${this.selectAttackHeight}`
    );
  }

  /**
   * Create background
   */
  private createBackground(): void {
    // Start with player-attack as default
    const backgroundKey = "player-attack";

    if (!this.scene.textures.exists(backgroundKey)) {
      console.error(`❌ [SelectAttack] Background texture "${backgroundKey}" not found`);
      return;
    }

    // Create background image
    this.backgroundImage = this.scene.add.image(0, 0, backgroundKey);
    this.backgroundImage.setOrigin(0, 0); // Top-left origin (matches CardInfo)

    // Scale to target width with proportional height (matches CardInfo scaling)
    const targetWidth = 1000;
    const originalWidth = this.backgroundImage.width;
    const originalHeight = this.backgroundImage.height;
    const scaleFactor = targetWidth / originalWidth;
    const scaledHeight = originalHeight * scaleFactor;

    // Apply scaling
    this.backgroundImage.setDisplaySize(targetWidth, scaledHeight);

    // Set dimensions for interactive area
    this.selectAttackWidth = targetWidth;
    this.selectAttackHeight = scaledHeight;

    // Add to container
    this.add(this.backgroundImage);

    console.log(
      `🖼️ [SelectAttack] Background created: ${this.selectAttackWidth}x${this.selectAttackHeight} (scale: ${scaleFactor.toFixed(2)})`
    );
  }

  /**
   * Setup event bus listeners
   */
  private setupEventBusListeners(): void {
    console.log(`🎮 [SelectAttack-${this.owner}] Setting up EventBus listeners...`);

    // Listen for zone visibility toggle (applies to all panels)
    SelectAttackEventBus.on("selectAttack:setZonesVisible", (visible) => {
      console.log(`🔍 [SelectAttack-${this.owner}] Zones visible: ${visible}`);
      useSelectAttackStore.getState().setZonesVisible(visible);

      if (visible) {
        this.enableZonePlotting();
        this.renderZones();
      } else {
        this.disableZonePlotting();
        this.clearZones();
      }
    });

    // Listen for visibility toggle based on owner
    if (this.owner === "opponent") {
      SelectAttackEventBus.on("selectAttack:setOpponentVisible", (visible) => {
        console.log(`👁️ [SelectAttack-opponent] Visibility: ${visible}`);
        useSelectAttackStore.getState().setOpponentVisible(visible);

        if (visible) {
          this.showWithAnimation();
        } else {
          this.setVisible(false);
        }
      });

      SelectAttackEventBus.on("selectAttack:setOpponentCardData", (cardData) => {
        console.log(`🎴 [SelectAttack-opponent] Card data set: ${cardData.name}`);
        this.setCardData(cardData);
      });

      SelectAttackEventBus.on("selectAttack:setOpponentHP", (hp) => {
        console.log(`❤️ [SelectAttack-opponent] HP set: ${hp}`);
        this.setCurrentHP(hp);
      });

      SelectAttackEventBus.on("selectAttack:setOpponentTurn", (turn) => {
        console.log(`⚔️ [SelectAttack-opponent] Turn set: ${turn}`);
        this.setTurnIndicator(turn);
      });

      SelectAttackEventBus.on("selectAttack:clearOpponentTurn", () => {
        console.log(`🚫 [SelectAttack-opponent] Turn cleared`);
        this.clearTurnIndicator();
      });

      SelectAttackEventBus.on("selectAttack:unlockOpponentAttack", () => {
        console.log(`🔓 [SelectAttack-opponent] Attack unlocked`);
        this.clearAttackSelection();
      });

      SelectAttackEventBus.on("selectAttack:clearOpponentCardData", () => {
        console.log(`🗑️ [SelectAttack-opponent] Card data cleared`);
        this.clearCardData();
      });
    } else {
      SelectAttackEventBus.on("selectAttack:setPlayerVisible", (visible) => {
        console.log(`👁️ [SelectAttack-player] Visibility: ${visible}`);
        useSelectAttackStore.getState().setPlayerVisible(visible);

        if (visible) {
          this.showWithAnimation();
        } else {
          this.setVisible(false);
        }
      });

      SelectAttackEventBus.on("selectAttack:setPlayerCardData", (cardData) => {
        console.log(`🎴 [SelectAttack-player] Card data set: ${cardData.name}`);
        this.setCardData(cardData);
      });

      SelectAttackEventBus.on("selectAttack:setPlayerHP", (hp) => {
        console.log(`❤️ [SelectAttack-player] HP set: ${hp}`);
        this.setCurrentHP(hp);
      });

      SelectAttackEventBus.on("selectAttack:setPlayerTurn", (turn) => {
        console.log(`⚔️ [SelectAttack-player] Turn set: ${turn}`);
        this.setTurnIndicator(turn);
      });

      SelectAttackEventBus.on("selectAttack:clearPlayerTurn", () => {
        console.log(`🚫 [SelectAttack-player] Turn cleared`);
        this.clearTurnIndicator();
      });

      SelectAttackEventBus.on("selectAttack:unlockPlayerAttack", () => {
        console.log(`🔓 [SelectAttack-player] Attack unlocked`);
        this.clearAttackSelection();
      });

      SelectAttackEventBus.on("selectAttack:clearPlayerCardData", () => {
        console.log(`🗑️ [SelectAttack-player] Card data cleared`);
        this.clearCardData();
      });
    }

    console.log(`✅ [SelectAttack-${this.owner}] EventBus listeners ready`);
  }

  /**
   * Set display mode (hidden, top, bottom)
   * Used for initial setup only
   */
  public setDisplayMode(mode: "hidden" | "top" | "bottom"): void {
    if (mode === "hidden") {
      this.setVisible(false);
      console.log(`👁️ [SelectAttack-${this.owner}] Hidden`);
    } else if (mode === "top") {
      // Top = Opponent attack panel (brownish/orange border)
      this.updateBackgroundImage("opponent-attack");
      this.setPosition(SelectAttack.TOP_POSITION.x, SelectAttack.TOP_POSITION.y);
      this.setVisible(true);
      console.log(
        `👁️ [SelectAttack-${this.owner}] Visible at TOP (opponent-attack) (${SelectAttack.TOP_POSITION.x}, ${SelectAttack.TOP_POSITION.y})`
      );
    } else if (mode === "bottom") {
      // Bottom = Player attack panel (blue border)
      this.updateBackgroundImage("player-attack");
      this.setPosition(SelectAttack.BOTTOM_POSITION.x, SelectAttack.BOTTOM_POSITION.y);
      this.setVisible(true);
      console.log(
        `👁️ [SelectAttack-${this.owner}] Visible at BOTTOM (player-attack) (${SelectAttack.BOTTOM_POSITION.x}, ${SelectAttack.BOTTOM_POSITION.y})`
      );
    }
  }

  /**
   * Update background image
   * @param textureKey - The texture key to use
   */
  private updateBackgroundImage(textureKey: string): void {
    if (!this.backgroundImage) return;

    if (!this.scene.textures.exists(textureKey)) {
      console.error(`❌ [SelectAttack] Background texture "${textureKey}" not found`);
      return;
    }

    // Update texture
    this.backgroundImage.setTexture(textureKey);

    // Reapply scaling to match CardInfo (target width = 1000)
    const targetWidth = 1000;
    const originalWidth = this.backgroundImage.width;
    const originalHeight = this.backgroundImage.height;
    const scaleFactor = targetWidth / originalWidth;
    const scaledHeight = originalHeight * scaleFactor;

    this.backgroundImage.setDisplaySize(targetWidth, scaledHeight);

    // Update dimensions
    this.selectAttackWidth = targetWidth;
    this.selectAttackHeight = scaledHeight;

    console.log(`🎨 [SelectAttack] Background updated to: ${textureKey} (scale: ${scaleFactor.toFixed(2)})`);
  }

  /**
   * Set card data to display
   */
  public setCardData(cardData: Card): void {
    this.currentCardData = cardData;
    this.currentHP = cardData.hp; // Initialize current HP to base HP
    this.renderCardData();
  }

  /**
   * Set current HP (for damage tracking)
   */
  public setCurrentHP(hp: number): void {
    this.currentHP = hp;
    this.updateHPDisplay();
  }

  /**
   * Set turn indicator (1st or 2nd attack)
   */
  public setTurnIndicator(turn: "1st" | "2nd"): void {
    this.turnIndicator = turn;
    this.updateTurnIndicator();
  }

  /**
   * Clear turn indicator
   */
  public clearTurnIndicator(): void {
    this.turnIndicator = undefined;
    this.updateTurnIndicator();
  }

  /**
   * Select an attack (circle, triangle, or cross)
   */
  public selectAttack(attack: "circle" | "triangle" | "cross"): void {
    if (this.selectedAttack) {
      console.warn(`⚠️ [SelectAttack-${this.owner}] Attack already selected: ${this.selectedAttack}`);
      return;
    }

    this.selectedAttack = attack;
    console.log(`⚔️ [SelectAttack-${this.owner}] Attack selected: ${attack}`);

    // Disable all attack zones
    this.disableAttackZones();

    // Show locked overlay
    this.showLockedOverlay();
  }

  /**
   * Clear attack selection
   */
  public clearAttackSelection(): void {
    this.selectedAttack = undefined;
    this.hideLockedOverlay();
    this.enableAttackZones();
    console.log(`🔓 [SelectAttack-${this.owner}] Attack selection cleared`);
  }

  /**
   * Clear card data
   */
  public clearCardData(): void {
    this.currentCardData = undefined;
    this.currentHP = undefined;
    this.turnIndicator = undefined;
    this.selectedAttack = undefined;
    this.clearCardDataObjects();
    this.clearAttackZones();
    this.hideLockedOverlay();
  }

  /**
   * Render card data
   */
  private renderCardData(): void {
    if (!this.currentCardData) return;

    console.log(`🎨 [SelectAttack-${this.owner}] Rendering card data for: ${this.currentCardData.name}`);

    // Clear existing card data objects
    this.clearCardDataObjects();

    const card = this.currentCardData;

    // Render Digimon Name (yellow color)
    const nameZone = SELECTATTACK_ZONES.DIGIMON_NAME;
    const nameText = this.scene.add.text(
      nameZone.x + 5,
      nameZone.y + nameZone.height / 2,
      card.name.toUpperCase(),
      {
        fontSize: "28px",
        fontFamily: FONTS.HEADING,
        color: "#ffff00", // Yellow
      }
    );
    nameText.setOrigin(0, 0.5);
    this.cardDataTexts.set("name", nameText);
    this.add(nameText);

    // Render HP (current HP, not base)
    this.updateHPDisplay();

    // Render Specialty Icon (copy from CardInfo type rendering logic)
    this.renderSpecialtyIcon(card);

    // Render Rank Badge (copy from CardInfo level rendering logic)
    this.renderRankBadge(card);

    // Render Circle Attack
    if (card.cAttack) {
      this.renderAttack("CIRCLE", card.cAttack, card.cPow.toString());
    }

    // Render Triangle Attack
    if (card.tAttack) {
      this.renderAttack("TRIANGLE", card.tAttack, card.tPow.toString());
    }

    // Render Cross Attack
    if (card.xAttack) {
      this.renderAttack("CROSS", card.xAttack, card.xPow.toString());

      // Render Cross Effect if available
      if (card.xEffect) {
        this.renderCrossEffect(card.xEffect);
      }
    }

    // Create interactive attack zones
    this.createAttackZones(card);
  }

  /**
   * Update HP display only
   */
  private updateHPDisplay(): void {
    // Remove existing HP text
    const existingHP = this.cardDataTexts.get("hp");
    if (existingHP) {
      existingHP.destroy();
      this.cardDataTexts.delete("hp");
    }

    if (this.currentHP === undefined) return;

    const hpZone = SELECTATTACK_ZONES.DIGIMON_HP;
    const hpText = this.scene.add.text(
      hpZone.x + hpZone.width / 2,
      hpZone.y + hpZone.height / 2,
      `${this.currentHP}`,
      {
        fontSize: "32px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    hpText.setOrigin(0.5, 0.5);
    this.cardDataTexts.set("hp", hpText);
    this.add(hpText);
  }

  /**
   * Render specialty icon (copy from CardInfo type rendering)
   */
  private renderSpecialtyIcon(card: Card): void {
    const specialtyZone = SELECTATTACK_ZONES.DIGIMON_SPECIALITY;

    // Determine icon type based on card properties
    const cardIcon = card.type === "option" ? "option" : card.specialty.toLowerCase();
    const iconKey = `assets/icons/icon-${cardIcon}.svg`;

    if (this.scene.textures.exists(iconKey)) {
      const specialtyIcon = this.scene.add.image(
        specialtyZone.x + specialtyZone.width / 2,
        specialtyZone.y + specialtyZone.height / 2,
        iconKey
      );
      specialtyIcon.setDisplaySize(specialtyZone.width - 4, specialtyZone.height - 4);
      this.cardDataTexts.set("specialtyIcon", specialtyIcon);
      this.add(specialtyIcon);
    } else {
      const specialtyText = this.scene.add.text(
        specialtyZone.x + specialtyZone.width / 2,
        specialtyZone.y + specialtyZone.height / 2,
        cardIcon.toUpperCase(),
        {
          fontSize: "14px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        }
      );
      specialtyText.setOrigin(0.5, 0.5);
      this.cardDataTexts.set("specialty", specialtyText);
      this.add(specialtyText);
    }
  }

  /**
   * Render rank badge (copy from CardInfo level rendering)
   */
  private renderRankBadge(card: Card): void {
    const rankZone = SELECTATTACK_ZONES.DIGIMON_RANK;

    // Determine rank based on card properties
    const cardRank =
      card.type === "option"
        ? "none"
        : card.isPartner
        ? "rp"
        : card.level.toLowerCase();

    if (cardRank !== "none") {
      const rankIconKey = `assets/icons/badge-${cardRank}.svg`;

      if (this.scene.textures.exists(rankIconKey)) {
        const rankIcon = this.scene.add.image(
          rankZone.x + rankZone.width / 2,
          rankZone.y + rankZone.height / 2,
          rankIconKey
        );
        rankIcon.setDisplaySize(rankZone.width - 4, rankZone.height - 4);
        this.cardDataTexts.set("rankIcon", rankIcon);
        this.add(rankIcon);
      } else {
        const rankText = this.scene.add.text(
          rankZone.x + rankZone.width / 2,
          rankZone.y + rankZone.height / 2,
          cardRank.toUpperCase(),
          {
            fontSize: "18px",
            fontFamily: FONTS.UI,
            color: "#ffffff",
          }
        );
        rankText.setOrigin(0.5, 0.5);
        this.cardDataTexts.set("rank", rankText);
        this.add(rankText);
      }
    }
  }

  /**
   * Render attack name and power
   */
  private renderAttack(type: "CIRCLE" | "TRIANGLE" | "CROSS", attackName: string, power: string): void {
    const attackZone = SELECTATTACK_ZONES[`${type}_ATTACK`];
    const powerZone = SELECTATTACK_ZONES[`${type}_POWER`];

    // Render attack name
    const attackText = this.scene.add.text(
      attackZone.x + 5,
      attackZone.y + attackZone.height / 2,
      attackName,
      {
        fontSize: "24px",
        fontFamily: FONTS.UI,
        color: "#ffffff",
      }
    );
    attackText.setOrigin(0, 0.5);
    this.cardDataTexts.set(`${type.toLowerCase()}Attack`, attackText);
    this.add(attackText);

    // Render power
    const powerText = this.scene.add.text(
      powerZone.x + powerZone.width / 2,
      powerZone.y + powerZone.height / 2,
      power,
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    powerText.setOrigin(0.5, 0.5);
    this.cardDataTexts.set(`${type.toLowerCase()}Power`, powerText);
    this.add(powerText);
  }

  /**
   * Render cross effect text
   */
  private renderCrossEffect(effectText: string): void {
    const effectZone = SELECTATTACK_ZONES.CROSS_EFFECT;

    const effect = this.scene.add.text(
      effectZone.x + 5,
      effectZone.y + effectZone.height / 2,
      effectText,
      {
        fontSize: "18px",
        fontFamily: FONTS.UI,
        color: "#ffff00",
      }
    );
    effect.setOrigin(0, 0.5);
    this.cardDataTexts.set("crossEffect", effect);
    this.add(effect);
  }

  /**
   * Update turn indicator display
   * Shows "1st Attack" (yellow) or "2nd Attack" (green)
   * Two lines, center aligned
   */
  private updateTurnIndicator(): void {
    // Remove existing turn indicator
    const existingIndicator = this.cardDataTexts.get("turnIndicator");
    if (existingIndicator) {
      existingIndicator.destroy();
      this.cardDataTexts.delete("turnIndicator");
    }

    if (!this.turnIndicator) return;

    const indicatorZone = SELECTATTACK_ZONES.TURN_INDICATOR;
    const color = this.turnIndicator === "1st" ? "#ffff00" : "#00ff00"; // Yellow or Green
    const text = `${this.turnIndicator}\nAttack`;

    const indicator = this.scene.add.text(
      indicatorZone.x + indicatorZone.width / 2,
      indicatorZone.y + indicatorZone.height / 2,
      text,
      {
        fontSize: "20px",
        fontFamily: FONTS.UI,
        color: color,
        align: "center",
      }
    );
    indicator.setOrigin(0.5, 0.5);
    this.cardDataTexts.set("turnIndicator", indicator);
    this.add(indicator);
  }

  /**
   * Create interactive attack zones
   */
  private createAttackZones(card: Card): void {
    // Clear existing zones
    this.clearAttackZones();

    // Only create zones if not already selected
    if (this.selectedAttack) return;

    // Create circle attack zone
    if (card.cAttack) {
      const circleZone = SELECTATTACK_ZONES.CIRCLE_ATTACK;
      const zone = this.scene.add.zone(
        circleZone.x,
        circleZone.y,
        circleZone.width,
        circleZone.height
      );
      zone.setOrigin(0, 0);
      zone.setInteractive({ useHandCursor: true });
      zone.on("pointerdown", () => this.onAttackZoneClick("circle"));
      this.add(zone);
      this.attackZones.set("circle", zone);
    }

    // Create triangle attack zone
    if (card.tAttack) {
      const triangleZone = SELECTATTACK_ZONES.TRIANGLE_ATTACK;
      const zone = this.scene.add.zone(
        triangleZone.x,
        triangleZone.y,
        triangleZone.width,
        triangleZone.height
      );
      zone.setOrigin(0, 0);
      zone.setInteractive({ useHandCursor: true });
      zone.on("pointerdown", () => this.onAttackZoneClick("triangle"));
      this.add(zone);
      this.attackZones.set("triangle", zone);
    }

    // Create cross attack zone
    if (card.xAttack) {
      const crossZone = SELECTATTACK_ZONES.CROSS_ATTACK;
      const zone = this.scene.add.zone(
        crossZone.x,
        crossZone.y,
        crossZone.width,
        crossZone.height
      );
      zone.setOrigin(0, 0);
      zone.setInteractive({ useHandCursor: true });
      zone.on("pointerdown", () => this.onAttackZoneClick("cross"));
      this.add(zone);
      this.attackZones.set("cross", zone);
    }

    console.log(`🎯 [SelectAttack-${this.owner}] Created ${this.attackZones.size} interactive attack zones`);
  }

  /**
   * Clear attack zones
   */
  private clearAttackZones(): void {
    this.attackZones.forEach((zone) => {
      zone.removeAllListeners();
      zone.destroy();
    });
    this.attackZones.clear();
  }

  /**
   * Enable attack zones (make interactive)
   */
  private enableAttackZones(): void {
    this.attackZones.forEach((zone) => {
      zone.setInteractive({ useHandCursor: true });
    });
  }

  /**
   * Disable attack zones (remove interactivity)
   */
  private disableAttackZones(): void {
    this.attackZones.forEach((zone) => {
      zone.disableInteractive();
    });
  }

  /**
   * Handle attack zone click
   */
  private onAttackZoneClick(attack: "circle" | "triangle" | "cross"): void {
    if (this.selectedAttack) return; // Already selected

    console.log(`🎯 [SelectAttack-${this.owner}] Attack zone clicked: ${attack}`);
    this.selectAttack(attack);

    // Emit event for external listeners (like game logic)
    if (this.owner === "opponent") {
      SelectAttackEventBus.emit("selectAttack:opponentAttackSelected", attack);
    } else {
      SelectAttackEventBus.emit("selectAttack:playerAttackSelected", attack);
    }
  }

  /**
   * Show locked overlay
   */
  private showLockedOverlay(): void {
    if (this.lockedOverlay) return;

    // Create container for overlay
    this.lockedOverlay = this.scene.add.container(0, 0);

    // Semi-transparent black background
    const overlay = this.scene.add.graphics();
    overlay.fillStyle(0x000000, 0.7);
    overlay.fillRect(0, 0, this.selectAttackWidth, this.selectAttackHeight);
    this.lockedOverlay.add(overlay);

    // Large "ATTACK SELECTED" text
    const lockedText = this.scene.add.text(
      this.selectAttackWidth / 2,
      this.selectAttackHeight / 2,
      "ATTACK\nSELECTED",
      {
        fontSize: "64px",
        fontFamily: FONTS.HEADING,
        color: "#ffff00",
        align: "center",
        stroke: "#000000",
        strokeThickness: 8,
      }
    );
    lockedText.setOrigin(0.5, 0.5);
    this.lockedOverlay.add(lockedText);

    // Add to container
    this.add(this.lockedOverlay);
    this.lockedOverlay.setDepth(1000); // On top of everything

    console.log(`🔒 [SelectAttack-${this.owner}] Locked overlay displayed`);
  }

  /**
   * Hide locked overlay
   */
  private hideLockedOverlay(): void {
    if (!this.lockedOverlay) return;

    this.lockedOverlay.destroy();
    this.lockedOverlay = undefined;
    console.log(`🔓 [SelectAttack-${this.owner}] Locked overlay hidden`);
  }

  /**
   * Clear card data objects
   */
  private clearCardDataObjects(): void {
    this.cardDataTexts.forEach((obj) => obj.destroy());
    this.cardDataTexts.clear();

    if (this.cardImage) {
      this.cardImage.destroy();
      this.cardImage = undefined;
    }
  }

  /**
   * Enable zone plotting (for debugging)
   */
  private enableZonePlotting(): void {
    if (this.zonePlottingGraphics) return;

    this.zonePlottingGraphics = this.scene.add.graphics();
    this.add(this.zonePlottingGraphics);

    // Enable pointer events on container
    this.setInteractive(
      new Phaser.Geom.Rectangle(
        0,
        0,
        this.selectAttackWidth,
        this.selectAttackHeight
      ),
      Phaser.Geom.Rectangle.Contains
    );

    this.on("pointerdown", this.onZonePlottingPointerDown, this);
    this.on("pointermove", this.onZonePlottingPointerMove, this);
    this.on("pointerup", this.onZonePlottingPointerUp, this);

    console.log("📐 [SelectAttack] Zone plotting enabled");
  }

  /**
   * Disable zone plotting
   */
  private disableZonePlotting(): void {
    if (!this.zonePlottingGraphics) return;

    this.zonePlottingGraphics.destroy();
    this.zonePlottingGraphics = undefined;

    this.disableInteractive();
    this.off("pointerdown", this.onZonePlottingPointerDown, this);
    this.off("pointermove", this.onZonePlottingPointerMove, this);
    this.off("pointerup", this.onZonePlottingPointerUp, this);

    console.log("📐 [SelectAttack] Zone plotting disabled");
  }

  /**
   * Zone plotting pointer down handler
   */
  private onZonePlottingPointerDown(pointer: Phaser.Input.Pointer): void {
    this.isDraggingZone = true;
    this.zoneDragStartX = pointer.x - this.x;
    this.zoneDragStartY = pointer.y - this.y;

    console.log(
      `🖱️ [SelectAttack] Zone plotting started at (${this.zoneDragStartX}, ${this.zoneDragStartY})`
    );
  }

  /**
   * Zone plotting pointer move handler
   */
  private onZonePlottingPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isDraggingZone || !this.zonePlottingGraphics) return;

    const currentX = pointer.x - this.x;
    const currentY = pointer.y - this.y;

    // Draw rectangle from start to current position
    this.zonePlottingGraphics.clear();
    this.zonePlottingGraphics.lineStyle(2, 0xff0000, 1);
    this.zonePlottingGraphics.strokeRect(
      this.zoneDragStartX,
      this.zoneDragStartY,
      currentX - this.zoneDragStartX,
      currentY - this.zoneDragStartY
    );
  }

  /**
   * Zone plotting pointer up handler
   */
  private onZonePlottingPointerUp(pointer: Phaser.Input.Pointer): void {
    if (!this.isDraggingZone) return;

    const endX = pointer.x - this.x;
    const endY = pointer.y - this.y;

    const width = Math.abs(endX - this.zoneDragStartX);
    const height = Math.abs(endY - this.zoneDragStartY);
    const x = Math.min(this.zoneDragStartX, endX);
    const y = Math.min(this.zoneDragStartY, endY);

    console.log(
      `📏 [SelectAttack] Zone created: { x: ${Math.round(x)}, y: ${Math.round(y)}, width: ${Math.round(width)}, height: ${Math.round(height)} }`
    );

    this.isDraggingZone = false;

    if (this.zonePlottingGraphics) {
      this.zonePlottingGraphics.clear();
    }
  }

  /**
   * Render zones (for visual debugging)
   */
  private renderZones(): void {
    this.clearZones();

    // Create zone graphics
    this.zoneGraphics = this.scene.add.graphics();
    this.add(this.zoneGraphics);

    // Render each zone
    Object.entries(SELECTATTACK_ZONES).forEach(([_key, zone]) => {
      // Draw zone rectangle
      this.zoneGraphics!.lineStyle(2, zone.color, 1);
      this.zoneGraphics!.fillStyle(zone.color, 0.1);
      this.zoneGraphics!.fillRect(zone.x, zone.y, zone.width, zone.height);
      this.zoneGraphics!.strokeRect(zone.x, zone.y, zone.width, zone.height);

      // Draw zone label
      const label = this.scene.add.text(
        zone.x + zone.width / 2,
        zone.y + zone.height / 2,
        zone.label,
        {
          fontSize: "12px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
          backgroundColor: "#000000",
          padding: { x: 4, y: 2 },
        }
      );
      label.setOrigin(0.5, 0.5);
      this.add(label);
      this.zoneLabels.push(label);
    });

    console.log(`📦 [SelectAttack] Rendered ${Object.keys(SELECTATTACK_ZONES).length} zones`);
  }

  /**
   * Clear zones
   */
  private clearZones(): void {
    if (this.zoneGraphics) {
      this.zoneGraphics.destroy();
      this.zoneGraphics = undefined;
    }

    this.zoneLabels.forEach((label) => label.destroy());
    this.zoneLabels = [];
  }

  /**
   * Show panel with entrance animation
   * - Opponent panel: slides down from above
   * - Player panel: slides up from below
   * - Animation duration: 200ms
   */
  private showWithAnimation(): void {
    // Calculate final position based on display mode
    const finalY = this.y;

    // Set initial position based on owner
    if (this.owner === "opponent") {
      // Opponent: start above, slide down
      this.y = finalY - this.selectAttackHeight - 20;
    } else {
      // Player: start below, slide up
      this.y = finalY + this.selectAttackHeight + 20;
    }

    // Make visible and animate to final position
    this.setVisible(true);

    this.scene.tweens.add({
      targets: this,
      y: finalY,
      duration: 200,
      ease: "Power2",
      onComplete: () => {
        console.log(`✨ [SelectAttack-${this.owner}] Entrance animation complete`);
      },
    });
  }

  /**
   * Cleanup
   */
  public override destroy(fromScene?: boolean): void {
    this.disableZonePlotting();
    this.clearZones();
    this.clearCardDataObjects();
    super.destroy(fromScene);
  }
}
