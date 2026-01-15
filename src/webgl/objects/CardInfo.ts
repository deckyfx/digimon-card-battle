import Phaser from "phaser";
import { CardInfoEventBus } from "../eventBuses/CardInfoEventBus";
import { useCardInfoStore } from "../store/cardInfoStore";
import type { Card } from "../loaders/cardData";
import { FONTS } from "../loaders/fontAssets";
import { isDigivolveOptionCard } from "../../system/PartnerConfig";

/**
 * CardInfo - Card information display panel
 *
 * Features:
 * - Displays detailed card information
 * - Zone plotting for layout design
 * - Relative coordinate system for nested objects
 */
/**
 * CardInfo Zone Definitions
 * All coordinates are relative to CardInfo position (0, 0 = top-left of CardInfo)
 */
export const CARDINFO_ZONES = {
  CARD_IMAGE: {
    x: 5,
    y: 30,
    width: 245,
    height: 245,
    color: 0x00ff00, // Green
    label: "Card Image",
  },
  CARD_NAME: {
    x: 264,
    y: 5,
    width: 479,
    height: 46,
    color: 0x3498db, // Blue
    label: "Card Name",
  },
  CARD_TYPE: {
    x: 763,
    y: 5,
    width: 48,
    height: 45,
    color: 0x9b59b6, // Purple
    label: "Card Type",
  },
  CARD_LEVEL: {
    x: 825,
    y: 2,
    width: 48,
    height: 47,
    color: 0xf39c12, // Orange
    label: "Card Level",
  },
  CARD_ICON: {
    x: 887,
    y: 7,
    width: 50,
    height: 46,
    color: 0xe74c3c, // Red
    label: "Card Icon",
  },
  CARD_HP: {
    x: 325,
    y: 59,
    width: 120,
    height: 41,
    color: 0x27ae60, // Emerald Green
    label: "Card HP",
  },
  CARD_CIRCLE_ATTACK: {
    x: 325,
    y: 106,
    width: 120,
    height: 41,
    color: 0x16a085, // Teal
    label: "Circle Attack",
  },
  CARD_TRIANGLE_ATTACK: {
    x: 325,
    y: 153,
    width: 120,
    height: 41,
    color: 0xe67e22, // Carrot Orange
    label: "Triangle Attack",
  },
  CARD_CROSS_ATTACK: {
    x: 325,
    y: 200,
    width: 120,
    height: 41,
    color: 0xc0392b, // Pomegranate Red
    label: "Cross Attack",
  },
  CARD_X_EFFECT: {
    x: 261,
    y: 248,
    width: 183,
    height: 23,
    color: 0x8e44ad, // Amethyst Purple
    label: "X Effect",
  },
  CARD_DP_POINT: {
    x: 474,
    y: 94,
    width: 55,
    height: 39,
    color: 0xf1c40f, // Sunflower Yellow
    label: "DP Point",
  },
  CARD_DP_BONUS: {
    x: 475,
    y: 171,
    width: 62,
    height: 48,
    color: 0xf39c12, // Orange
    label: "DP Bonus",
  },
  CARD_SUPPORT_EFFECT: {
    x: 553,
    y: 63,
    width: 434,
    height: 187,
    color: 0x2ecc71, // Emerald
    label: "Support Effect",
  },
} as const;

export class CardInfo extends Phaser.GameObjects.Container {
  // Position constants
  public static readonly TOP_POSITION = { x: 135, y: 50 };
  public static readonly BOTTOM_POSITION = { x: 135, y: 390 };

  // Dimensions (determined from loaded image)
  private cardInfoWidth: number = 0;
  private cardInfoHeight: number = 0;

  // Zone plotting helpers (for debugging - relative to CardInfo position)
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

  // Card data text/image objects
  private cardDataTexts: Map<
    string,
    Phaser.GameObjects.Text | Phaser.GameObjects.Image
  > = new Map();
  private cardImage?: Phaser.GameObjects.Image;

  /**
   * Create CardInfo object
   * @param scene - Phaser scene
   * @param x - X position
   * @param y - Y position
   */
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);

    // Set depth to render above BattleBoard and all cards
    this.setDepth(1000);

    // Add to scene
    scene.add.existing(this);

    // Create background
    this.createBackground();

    // Setup event bus listeners
    this.setupEventBusListeners();

    // Initialize zones based on initial state
    const initialZonesVisible = useCardInfoStore.getState().zonesVisible;
    if (initialZonesVisible) {
      this.enableZonePlotting();
      this.renderZones();
    }

    // Set initial visibility based on display mode
    const initialDisplayMode = useCardInfoStore.getState().displayMode;
    if (initialDisplayMode === "hidden") {
      this.setVisible(false);
    }

    console.log(
      `📄 [CardInfo] Created at (${x}, ${y}) with size ${this.cardInfoWidth}x${this.cardInfoHeight}`
    );
  }

  /**
   * Create background
   */
  private createBackground(): void {
    // Load background image
    this.backgroundImage = this.scene.add.image(0, 0, "card-info");
    this.backgroundImage.setOrigin(0, 0); // Top-left origin

    // Scale to target width with proportional height
    const targetWidth = 1000;
    const originalWidth = this.backgroundImage.width;
    const originalHeight = this.backgroundImage.height;
    const scaleFactor = targetWidth / originalWidth;
    const scaledHeight = originalHeight * scaleFactor;

    // Apply scaling
    this.backgroundImage.setDisplaySize(targetWidth, scaledHeight);

    // Set dimensions for interactive area
    this.cardInfoWidth = targetWidth;
    this.cardInfoHeight = scaledHeight;

    // Add to container
    this.add(this.backgroundImage);
  }

  /**
   * Setup event bus listeners
   */
  private setupEventBusListeners(): void {
    // Zone visibility event
    CardInfoEventBus.on("cardInfo:setZonesVisible", (visible) => {
      this.setZonesVisible(visible);
    });

    // Display mode event
    CardInfoEventBus.on("cardInfo:setDisplayMode", (mode) => {
      this.setDisplayMode(mode);
    });

    // Set card data event
    CardInfoEventBus.on("cardInfo:setCardData", (cardData) => {
      this.setCardData(cardData);
    });

    // Clear card data event
    CardInfoEventBus.on("cardInfo:clearCardData", () => {
      this.currentCardData = undefined;
      this.clearCardData();
    });
  }

  /**
   * Set zone visibility (for debug purposes)
   * @param visible - Whether to enable zone plotting
   */
  public setZonesVisible(visible: boolean): void {
    console.log(`🎨 [CardInfo] setZonesVisible called with visible=${visible}`);

    useCardInfoStore.getState().setZonesVisible(visible);

    if (visible) {
      console.log(`🎨 [CardInfo] Enabling zones (visible=true)`);
      // Enable zone plotting (click and drag to measure)
      this.enableZonePlotting();
      // Render zone boxes
      this.renderZones();
    } else {
      console.log(`🎨 [CardInfo] Disabling zones (visible=false)`);
      // Disable zone plotting
      this.disableZonePlotting();
      // Clear zone boxes
      this.clearZones();
    }

    console.log(
      `🎨 [CardInfo] Zone visibility: ${visible ? "ON" : "OFF"} (plotting ${
        visible ? "enabled" : "disabled"
      })`
    );
  }

  /**
   * Set display mode (hidden, top, bottom)
   * @param mode - Display mode
   */
  public setDisplayMode(mode: "hidden" | "top" | "bottom"): void {
    useCardInfoStore.getState().setDisplayMode(mode);

    if (mode === "hidden") {
      // Hide the CardInfo
      this.setVisible(false);
      // Also hide zones when CardInfo is hidden
      this.clearZones();
    } else {
      // Show the CardInfo
      this.setVisible(true);

      // Move to the appropriate position
      if (mode === "top") {
        this.setPosition(CardInfo.TOP_POSITION.x, CardInfo.TOP_POSITION.y);
      } else if (mode === "bottom") {
        this.setPosition(
          CardInfo.BOTTOM_POSITION.x,
          CardInfo.BOTTOM_POSITION.y
        );
      }

      // Re-render zones if they were visible
      const currentZonesVisible = useCardInfoStore.getState().zonesVisible;
      if (currentZonesVisible) {
        this.renderZones();
      }
    }

    console.log(`📍 [CardInfo] Display mode: ${mode}`);
  }

  /**
   * Enable zone plotting for debugging
   * Allows clicking and dragging to measure zones relative to CardInfo position
   */
  public enableZonePlotting(): void {
    // Create graphics for zone plotting
    this.zonePlottingGraphics = this.scene.add.graphics();
    this.zonePlottingGraphics.setDepth(10000); // Above everything

    // Make the CardInfo interactive for zone plotting
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, this.cardInfoWidth, this.cardInfoHeight),
      Phaser.Geom.Rectangle.Contains
    );

    // Setup input handlers
    this.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      // Get pointer position relative to CardInfo
      const localX = pointer.x - this.x;
      const localY = pointer.y - this.y;

      console.log(
        `🖱️ [CardInfo Click] x: ${Math.round(localX)}, y: ${Math.round(localY)}`
      );

      // Start drag tracking
      this.isDraggingZone = true;
      this.zoneDragStartX = localX;
      this.zoneDragStartY = localY;
    });

    this.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.isDraggingZone && this.zonePlottingGraphics) {
        // Clear previous rectangle
        this.zonePlottingGraphics.clear();

        // Get pointer position relative to CardInfo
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
        this.zonePlottingGraphics.strokeRect(
          screenX,
          screenY,
          rectWidth,
          rectHeight
        );
        this.zonePlottingGraphics.fillStyle(0x00ff00, 0.2);
        this.zonePlottingGraphics.fillRect(
          screenX,
          screenY,
          rectWidth,
          rectHeight
        );
      }
    });

    this.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (this.isDraggingZone) {
        // Get pointer position relative to CardInfo
        const localX = pointer.x - this.x;
        const localY = pointer.y - this.y;

        // Calculate rectangle dimensions
        const rectX = Math.min(this.zoneDragStartX, localX);
        const rectY = Math.min(this.zoneDragStartY, localY);
        const rectWidth = Math.abs(localX - this.zoneDragStartX);
        const rectHeight = Math.abs(localY - this.zoneDragStartY);

        // Log drag completion (relative to CardInfo)
        console.log(
          `🎯 [Zone Complete] x: ${Math.round(rectX)}, y: ${Math.round(
            rectY
          )}, ` +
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

    console.log(
      "🎮 [CardInfo] Zone plotting enabled (coordinates relative to CardInfo)"
    );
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

    console.log("🎮 [CardInfo] Zone plotting disabled");
  }

  /**
   * Render zone boxes for visual display (similar to BattleBoard)
   */
  private renderZones(): void {
    // Clear any existing zones first
    this.clearZones();

    // Create graphics for zone rendering
    this.zoneGraphics = this.scene.add.graphics();
    this.zoneGraphics.setDepth(100); // Above background but below interactive elements

    // Iterate through zones and render them
    Object.entries(CARDINFO_ZONES).forEach(([_key, zone]) => {
      // Calculate absolute screen coordinates
      const screenX = this.x + zone.x;
      const screenY = this.y + zone.y;

      // Draw filled rectangle with semi-transparent color
      this.zoneGraphics!.fillStyle(zone.color, 0.3);
      this.zoneGraphics!.fillRect(screenX, screenY, zone.width, zone.height);

      // Draw border
      this.zoneGraphics!.lineStyle(2, zone.color, 1);
      this.zoneGraphics!.strokeRect(screenX, screenY, zone.width, zone.height);

      // Convert hex color to CSS color string for text
      const hexColor = `#${zone.color.toString(16).padStart(6, "0")}`;

      // Add label
      const labelText = this.scene.add.text(
        screenX + 5,
        screenY + 5,
        zone.label,
        {
          fontSize: "14px",
          fontFamily: "Arial",
          color: hexColor,
          backgroundColor: "#00000088",
          padding: { x: 5, y: 3 },
        }
      );
      labelText.setDepth(101); // Above zone graphics
      this.zoneLabels.push(labelText);
    });

    console.log(
      `📦 [CardInfo] Zones rendered (${
        Object.keys(CARDINFO_ZONES).length
      } zones) at position (${this.x}, ${this.y})`
    );
  }

  /**
   * Clear zone boxes
   */
  private clearZones(): void {
    console.log(
      `📦 [CardInfo] clearZones called - has graphics: ${!!this
        .zoneGraphics}, labels count: ${this.zoneLabels.length}`
    );

    // Clear and destroy graphics
    if (this.zoneGraphics) {
      this.zoneGraphics.clear();
      this.zoneGraphics.destroy();
      this.zoneGraphics = undefined;
      console.log("📦 [CardInfo] Graphics cleared and destroyed");
    }

    // Destroy all zone labels
    if (this.zoneLabels.length > 0) {
      this.zoneLabels.forEach((label) => label.destroy());
      this.zoneLabels = [];
      console.log("📦 [CardInfo] Labels destroyed");
    }

    console.log("📦 [CardInfo] Zones cleared");
  }

  /**
   * Get CardInfo dimensions
   */
  public getDimensions(): { width: number; height: number } {
    return {
      width: this.cardInfoWidth,
      height: this.cardInfoHeight,
    };
  }

  /**
   * Set card data and render it in zones
   */
  public setCardData(cardData: Card): void {
    this.currentCardData = cardData;
    this.renderCardData();
    console.log(`📋 [CardInfo] Card data set: ${cardData.name}`);
  }

  /**
   * Render card data in zones
   */
  private renderCardData(): void {
    // Clear existing card data
    this.clearCardData();

    if (!this.currentCardData) return;

    const card = this.currentCardData;

    // Render card image
    const imageKey = `assets/cards/${card.number}.png`;
    console.log(
      `🖼️ [CardInfo] Trying to load card image with key: ${imageKey}, exists: ${this.scene.textures.exists(
        imageKey
      )}`
    );
    if (this.scene.textures.exists(imageKey)) {
      const zone = CARDINFO_ZONES.CARD_IMAGE;
      this.cardImage = this.scene.add.image(zone.x, zone.y, imageKey);
      this.cardImage.setOrigin(0, 0);
      this.cardImage.setDisplaySize(zone.width, zone.height);
      this.add(this.cardImage);
    } else {
      console.warn(`⚠️ [CardInfo] Card image not found for key: ${imageKey}`);
    }

    // Render card name
    const nameZone = CARDINFO_ZONES.CARD_NAME;
    const nameText = this.scene.add.text(
      nameZone.x + 5,
      nameZone.y + 5,
      card.name.toUpperCase(),
      {
        fontSize: "28px",
        fontFamily: FONTS.HEADING,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("name", nameText);
    this.add(nameText);

    // Render card type (icon using Card.ts logic from line 1356-1360)
    const typeZone = CARDINFO_ZONES.CARD_TYPE;

    // Determine icon type based on card properties
    const cardIcon = isDigivolveOptionCard(card.number)
      ? "digivolve"
      : card.type === "option"
      ? "option"
      : card.specialty.toLowerCase();

    const iconKey = `assets/icons/icon-${cardIcon}.svg`;
    console.log(
      `🔷 [CardInfo] Trying to load card icon: ${iconKey}, type: ${card.type}, specialty: ${card.specialty}`
    );

    if (this.scene.textures.exists(iconKey)) {
      const typeIcon = this.scene.add.image(
        typeZone.x + typeZone.width / 2,
        typeZone.y + typeZone.height / 2,
        iconKey
      );
      typeIcon.setDisplaySize(typeZone.width - 4, typeZone.height - 4);
      this.cardDataTexts.set("typeIcon", typeIcon);
      this.add(typeIcon);
    } else {
      const typeText = this.scene.add.text(
        typeZone.x + 5,
        typeZone.y + 5,
        cardIcon.toUpperCase(),
        {
          fontSize: "16px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        }
      );
      this.cardDataTexts.set("type", typeText);
      this.add(typeText);
    }

    // Render card level (badge icon using Card.ts logic from line 1362-1367)
    const levelZone = CARDINFO_ZONES.CARD_LEVEL;

    // Determine rank based on card properties
    const cardRank =
      card.type === "option"
        ? "none" // Don't render badge for options
        : card.isPartner
        ? "rp"
        : card.level.toLowerCase();

    console.log(
      `⭐ [CardInfo] Card rank: ${cardRank}, type: ${card.type}, isPartner: ${card.isPartner}, level: ${card.level}`
    );

    if (cardRank !== "none") {
      const levelIconKey = `assets/icons/badge-${cardRank}.svg`;
      console.log(`⭐ [CardInfo] Trying to load level badge: ${levelIconKey}`);

      if (this.scene.textures.exists(levelIconKey)) {
        const levelIcon = this.scene.add.image(
          levelZone.x + levelZone.width / 2,
          levelZone.y + levelZone.height / 2,
          levelIconKey
        );
        levelIcon.setDisplaySize(levelZone.width - 4, levelZone.height - 4);
        this.cardDataTexts.set("levelIcon", levelIcon);
        this.add(levelIcon);
      } else {
        const levelText = this.scene.add.text(
          levelZone.x + 5,
          levelZone.y + 5,
          cardRank.toUpperCase(),
          {
            fontSize: "22px",
            fontFamily: FONTS.UI,
            color: "#ffffff",
          }
        );
        this.cardDataTexts.set("level", levelText);
        this.add(levelText);
      }
    } else {
      // For option cards, don't render anything in the level zone
      console.log(`⭐ [CardInfo] Skipping level badge for option card`);
    }

    // Render card icon (specialty)
    const iconZone = CARDINFO_ZONES.CARD_ICON;
    const iconText = this.scene.add.text(
      iconZone.x + 5,
      iconZone.y + 5,
      card.specialty.toUpperCase(),
      {
        fontSize: "22px",
        fontFamily: FONTS.UI,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("icon", iconText);
    this.add(iconText);

    // Render HP (just number)
    const hpZone = CARDINFO_ZONES.CARD_HP;
    const hpText = this.scene.add.text(hpZone.x + 5, hpZone.y, `${card.hp}`, {
      fontSize: "40px",
      fontFamily: FONTS.NUMBERS,
      color: "#ffffff",
    });
    this.cardDataTexts.set("hp", hpText);
    this.add(hpText);

    // Render Circle Attack (just number)
    const circleZone = CARDINFO_ZONES.CARD_CIRCLE_ATTACK;
    const circleText = this.scene.add.text(
      circleZone.x + 5,
      circleZone.y,
      `${card.cPow}`,
      {
        fontSize: "40px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("circle", circleText);
    this.add(circleText);

    // Render Triangle Attack (just number)
    const triangleZone = CARDINFO_ZONES.CARD_TRIANGLE_ATTACK;
    const triangleText = this.scene.add.text(
      triangleZone.x + 5,
      triangleZone.y,
      `${card.tPow}`,
      {
        fontSize: "40px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("triangle", triangleText);
    this.add(triangleText);

    // Render Cross Attack (just number)
    const crossZone = CARDINFO_ZONES.CARD_CROSS_ATTACK;
    const crossText = this.scene.add.text(
      crossZone.x + 5,
      crossZone.y,
      `${card.xPow}`,
      {
        fontSize: "40px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("cross", crossText);
    this.add(crossText);

    // Render X Effect
    const xEffectZone = CARDINFO_ZONES.CARD_X_EFFECT;
    const xEffectText = this.scene.add.text(
      xEffectZone.x + 5,
      xEffectZone.y + 3,
      (card.xEffect || "NONE").toUpperCase(),
      {
        fontSize: "18px",
        fontFamily: FONTS.UI,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("xEffect", xEffectText);
    this.add(xEffectText);

    // Render DP Point (just number)
    const dpPointZone = CARDINFO_ZONES.CARD_DP_POINT;
    const dpPointText = this.scene.add.text(
      dpPointZone.x + 10,
      dpPointZone.y,
      `${card.dpr}`,
      {
        fontSize: "40px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("dpPoint", dpPointText);
    this.add(dpPointText);

    // Render DP Bonus (just number with +)
    const dpBonusZone = CARDINFO_ZONES.CARD_DP_BONUS;
    const dpBonusText = this.scene.add.text(
      dpBonusZone.x + 10,
      dpBonusZone.y + 5,
      `${card.dpb}`,
      {
        fontSize: "40px",
        fontFamily: FONTS.NUMBERS,
        color: "#ffffff",
      }
    );
    this.cardDataTexts.set("dpBonus", dpBonusText);
    this.add(dpBonusText);

    // Render Support Effect (larger font for spacious area)
    const supportZone = CARDINFO_ZONES.CARD_SUPPORT_EFFECT;
    const supportText = this.scene.add.text(
      supportZone.x + 5,
      supportZone.y + 5,
      (card.support || "NONE").toUpperCase(),
      {
        fontSize: "28px",
        fontFamily: FONTS.UI,
        color: "#ffffff",
        wordWrap: { width: supportZone.width - 10 },
      }
    );
    this.cardDataTexts.set("support", supportText);
    this.add(supportText);

    console.log(`📋 [CardInfo] Card data rendered for: ${card.name}`);
  }

  /**
   * Clear card data rendering
   */
  private clearCardData(): void {
    // Destroy all text/image objects (both Text and Image types)
    this.cardDataTexts.forEach((gameObject) => gameObject.destroy());
    this.cardDataTexts.clear();

    // Destroy card image
    if (this.cardImage) {
      this.cardImage.destroy();
      this.cardImage = undefined;
    }
  }

  /**
   * Cleanup
   */
  public override destroy(): void {
    // Disable zone plotting
    this.disableZonePlotting();

    // Clear zone rendering
    this.clearZones();

    // Clear card data
    this.clearCardData();

    // Call parent destroy
    super.destroy();
  }
}
