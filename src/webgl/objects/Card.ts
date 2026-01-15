import Phaser from "phaser";
import { CardEventBus } from "../eventBuses/CardEventBus";
import { BattleBoardEventBus } from "../eventBuses/BattleBoardEventBus";
import { type Card as CardData } from "../loaders/cardData";
import { isDigivolveOptionCard } from "../../system/PartnerConfig";
import { FONTS } from "../loaders/fontAssets";

/**
 * Card type - determines frame border asset
 */
export type CardType =
  | "Fire"
  | "Ice"
  | "Nature"
  | "Darkness"
  | "Rare"
  | "Option";

/**
 * Card rank - determines badge icon on top left
 */
export type CardRank = "R" | "C" | "U" | "A" | "Rp" | "None";

/**
 * Card icon - determines modifier icon on top right
 */
export type CardIcon =
  | "Fire"
  | "Ice"
  | "Nature"
  | "Darkness"
  | "Rare"
  | "Digivolve"
  | "Option"
  | "None";

/**
 * Card Object
 * Represents a playable card with face up/down states and flip animation
 */
/**
 * Card display states (affects dimensions)
 */
export type CardDisplayState = "normal" | "stocked" | "pilled";

/**
 * Card dimension presets for 16:9 display
 * (Width-skewed from original 1:1 TV ratio)
 *
 * Usage contexts:
 * - normal: Hand cards & Active Digimon (full size)
 * - stocked: DP slots (half size)
 * - pilled: Deck pile & Trash pile (rotated -90°)
 */
export const CardDimensions = {
  normal: { width: 158, height: 146, rotation: 0 }, // Hand & Active Digimon
  stocked: { width: 75, height: 70, rotation: 0 }, // DP slots
  pilled: { width: 60, height: 96, rotation: -90 }, // Deck & Trash piles
} as const;

/**
 * Card face image dimensions for each display state
 * These are the actual image dimensions (before rotation)
 */
export const CardImageDimensions = {
  normal: { width: 143, height: 110 },
  stocked: { width: 67, height: 52 },
  pilled: { width: 54, height: 70 },
} as const;

const MOVE_FLIP_DURATION = 300;

/**
 * Card constructor options
 */
export interface CardOptions {
  cardData?: CardData; // Initial card data
  faceUp?: boolean; // Initial face up state (default: false)
  displayState?: CardDisplayState; // Initial display state (default: "normal")
  listenToEventBus?: boolean; // Whether to set up event bus listeners (default: false, only for debug)
  unique_id?: string; // Unique identifier for this card instance (for duplicate cards in deck)
  owner?: "player" | "opponent"; // Card owner for BattleBoard integration
  cardPosition?: string; // Card position for BattleBoard integration (e.g., "hand-0", "active-0", "trash")
}

export class Card extends Phaser.GameObjects.Container {
  // Base dimensions (mutable based on display state)
  private cardWidth: number = CardDimensions.normal.width; // 160
  private cardHeight: number = CardDimensions.normal.height; // 145
  private currentDisplayState: CardDisplayState = "normal";
  private isFaceUp = false;

  // Card properties
  private _cardId: string = "002";
  private _cardType: CardType = "Fire"; // Determines frame border asset
  private _cardRank: CardRank = "R"; // Determines badge icon
  private _cardIcon: CardIcon = "Fire"; // Determines modifier icon (top right)
  private _rankIconVisible: boolean = true; // Track rank icon visibility
  private _iconVisible: boolean = true; // Track modifier icon visibility
  private _displayHP: boolean = false; // Whether to display HP bar
  private _HP: number = 0; // Current HP value

  // BattleBoard integration properties
  public unique_id?: string; // Unique identifier for this card instance (handles duplicate cards)
  public owner?: "player" | "opponent"; // Card owner
  public cardPosition?: string; // Card position in BattleBoard (renamed from 'position' to avoid Phaser Container conflict)

  // Visual elements
  private frameImage!: Phaser.GameObjects.Image; // Card frame (type-based)
  private faceUpImage!: Phaser.GameObjects.Image;
  private faceDownImage!: Phaser.GameObjects.Image;
  private rankIcon!: Phaser.GameObjects.Image; // Top-left badge (rank-based)
  private modifierIcon!: Phaser.GameObjects.Image; // Top-right modifier icon (icon-based)
  private glowOverlay!: Phaser.GameObjects.Rectangle;
  private highlightActive: boolean = false;
  private highlightGlow?: Phaser.GameObjects.Rectangle;
  private highlightTween?: Phaser.Tweens.Tween;
  private reflectionOverlay!: Phaser.GameObjects.Graphics;
  private reflectionTimer?: Phaser.Time.TimerEvent;
  private badgeImage?: Phaser.GameObjects.Image;
  private badgeBounceTween?: Phaser.Tweens.Tween;
  private hpBar?: Phaser.GameObjects.Rectangle; // Black background for HP display
  private hpText?: Phaser.GameObjects.Text; // HP text display
  private hpTween?: Phaser.Tweens.Tween; // HP counting animation tween
  private currentDisplayedHP: number = 0; // Current displayed HP value for animation

  // Card face image dimensions (actual image size)
  private readonly CARD_IMAGE_WIDTH = 145;
  private readonly CARD_IMAGE_HEIGHT = 110;

  // Card face image positioning (offset from center)
  private readonly CARD_IMAGE_X = 0; // Horizontal offset (0 = centered)
  private readonly CARD_IMAGE_Y = 0; // Vertical offset (0 = centered)

  constructor(scene: Phaser.Scene, x: number, y: number, options?: CardOptions) {
    super(scene, x, y);

    // Apply initial options
    if (options?.displayState) {
      this.currentDisplayState = options.displayState;
      const dims = CardDimensions[options.displayState];
      this.cardWidth = dims.width;
      this.cardHeight = dims.height;
      this.angle = dims.rotation; // Apply initial rotation
    }

    if (options?.faceUp !== undefined) {
      this.isFaceUp = options.faceUp;
    }

    // Set BattleBoard integration properties
    if (options?.unique_id) {
      this.unique_id = options.unique_id;
    }
    if (options?.owner) {
      this.owner = options.owner;
    }
    if (options?.cardPosition) {
      this.cardPosition = options.cardPosition;
    }

    this.createParticleTexture();
    this.createCard();
    this.createHighlightGlow();
    this.createReflectionOverlay();
    this.setupInteraction();

    // Only set up event bus listeners if explicitly enabled (for debug mode)
    if (options?.listenToEventBus) {
      this.setupEventBusListeners();
    }

    // Apply card data after card is created
    if (options?.cardData) {
      this.setCardData(options.cardData);
    }

    scene.add.existing(this);
  }

  /**
   * SINGLETON EVENT BUS: Listen to events from React (or anywhere)
   * This decouples React from Phaser - no timing issues!
   */
  private setupEventBusListeners(): void {
    console.log("🟡 [Card] Setting up EventBus listeners...");

    // Listen for setCardData (sets all card properties at once)
    CardEventBus.on("card:setCardData", (cardData) => {
      console.log(`🟢 [Card] EventBus received - card:setCardData`);
      this.setCardData(cardData);
    });

    // Listen for HP display toggle
    CardEventBus.on("card:setDisplayHP", (display) => {
      console.log(`🟢 [Card] EventBus received - card:setDisplayHP:`, display);
      this.setDisplayHP(display);
    });

    // Listen for HP value change
    CardEventBus.on("card:setHP", (hp) => {
      console.log(`🟢 [Card] EventBus received - card:setHP:`, hp);
      this.setHP(hp);
    });

    // Listen for unified transition (move/flip/state change)
    CardEventBus.on("card:transition", (data) => {
      console.log(`🟢 [Card] EventBus received - card:transition:`, data);
      this.transition(
        data.targetPosition,
        data.targetState,
        data.targetFaceUp,
        data.duration
      );
    });

    // Listen for card effects
    CardEventBus.on("card:toggleHighlight", () => {
      console.log(`🟢 [Card] EventBus received - card:toggleHighlight`);
      this.setHighlight(!this.highlightActive);
    });

    CardEventBus.on("card:setBadge", (data) => {
      console.log(`🟢 [Card] EventBus received - card:setBadge:`, data);
      this.setBadge(data.type, data.duration);
    });

    CardEventBus.on("card:toggleReflection", () => {
      console.log(`🟢 [Card] EventBus received - card:toggleReflection`);
      const isRunning = this.reflectionTimer !== undefined;
      if (isRunning) {
        this.stopReflectionEffect();
      } else {
        this.startReflectionEffect([2000, 5000]);
      }
    });

    CardEventBus.on("card:brightEffect", (options) => {
      console.log(`🟢 [Card] EventBus received - card:brightEffect:`, options);
      this.brightEffect(options);
    });

    console.log("✅ [Card] EventBus listeners registered!");
  }

  private createParticleTexture(): void {
    // Create soft glow circle (for center flash)
    if (!this.scene.textures.exists("softGlow")) {
      const graphics = this.scene.add.graphics();
      graphics.fillStyle(0xffffff, 1);

      // Draw a soft-edged circle with gradient effect
      for (let i = 0; i < 5; i++) {
        graphics.fillStyle(0xffffff, 1 - i * 0.15);
        graphics.fillCircle(16, 16, 16 - i * 3);
      }

      graphics.generateTexture("softGlow", 32, 32);
      graphics.destroy();
    }

    // Create needle/line texture (for focus rays)
    if (!this.scene.textures.exists("lightNeedle")) {
      const graphics = this.scene.add.graphics();

      // Draw a vertical needle with gradient alpha
      // Bright center, fading to edges
      const needleWidth = 4;
      const needleHeight = 64;

      // Center bright line
      graphics.fillStyle(0xffffff, 1);
      graphics.fillRect(30, 0, needleWidth, needleHeight);

      // Side glow (left)
      graphics.fillStyle(0xffffff, 0.5);
      graphics.fillRect(28, 0, 2, needleHeight);

      // Side glow (right)
      graphics.fillStyle(0xffffff, 0.5);
      graphics.fillRect(34, 0, 2, needleHeight);

      // Outer glow
      graphics.fillStyle(0xffffff, 0.2);
      graphics.fillRect(26, 0, 2, needleHeight);
      graphics.fillRect(36, 0, 2, needleHeight);

      graphics.generateTexture("lightNeedle", 64, 64);
      graphics.destroy();
    }
  }

  private createCard(): void {
    // Face down image (card back)
    const backPath = "assets/cards/back.png";
    this.faceDownImage = this.scene.add.image(0, 0, backPath);
    this.faceDownImage.setOrigin(0.5);
    this.faceDownImage.setDisplaySize(this.cardWidth, this.cardHeight);

    // Create card frame (specialty-based)
    const framePath = this.getFramePath();
    this.frameImage = this.scene.add.image(0, 0, framePath);
    this.frameImage.setOrigin(0.5);
    this.frameImage.setDisplaySize(this.cardWidth, this.cardHeight);

    // Face up image (card face) - manually positioned
    // Dimensions: 145x110 (width x height)
    // Position: adjustable via CARD_IMAGE_X and CARD_IMAGE_Y constants
    const facePath = `assets/cards/${this._cardId}.png`;
    console.log(
      `🎴 [Card] Creating face image: ${facePath}, size: ${this.CARD_IMAGE_WIDTH}x${this.CARD_IMAGE_HEIGHT}, pos: (${this.CARD_IMAGE_X}, ${this.CARD_IMAGE_Y})`
    );
    this.faceUpImage = this.scene.add.image(
      this.CARD_IMAGE_X,
      this.CARD_IMAGE_Y,
      facePath
    );
    this.faceUpImage.setOrigin(0.5);
    this.faceUpImage.setDisplaySize(
      this.CARD_IMAGE_WIDTH,
      this.CARD_IMAGE_HEIGHT
    );
    console.log(
      `🎴 [Card] Face image created, visible: ${this.faceUpImage.visible}, alpha: ${this.faceUpImage.alpha}`
    );

    // Rank icon (top left) - positioned based on current display state
    // Initial positions match the display state (default: normal)
    const { iconSize, badgeY, rankIconX, modifierIconX } = this.getIconLayout(
      this.currentDisplayState
    );

    const rankIconPath = this.getRankIconPath(this._cardRank);
    // Create rank icon with placeholder texture (will be updated based on rank)
    const initialRankTexture = rankIconPath || "assets/icons/badge-r.svg";
    this.rankIcon = this.scene.add.image(rankIconX, badgeY, initialRankTexture);
    this.rankIcon.setOrigin(0.5);
    this.rankIcon.setDisplaySize(iconSize, iconSize);
    // Hide if rank is None (will be properly set by setFaceDown)
    if (rankIconPath === null) {
      this.rankIcon.setAlpha(0);
    }

    // Modifier icon (top right) - same Y position as rank icon
    // Determined by card icon property (independent of card type)
    const modifierIconPath = this.getIconPath();
    const initialModifierTexture =
      modifierIconPath || "assets/icons/icon-fire.svg";
    this.modifierIcon = this.scene.add.image(
      modifierIconX,
      badgeY,
      initialModifierTexture
    );
    this.modifierIcon.setOrigin(0.5);
    this.modifierIcon.setDisplaySize(iconSize, iconSize);
    // Hide if icon is None (will be properly set by setFaceDown)
    if (modifierIconPath === null) {
      this.modifierIcon.setAlpha(0);
    }

    // Create glow overlay (white, initially invisible)
    this.glowOverlay = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth,
      this.cardHeight,
      0xffffff,
      0
    );
    this.glowOverlay.setOrigin(0.5);
    this.glowOverlay.setBlendMode(Phaser.BlendModes.ADD);

    // Create HP bar and text (initially hidden)
    const hpBarHeight = 20;
    const hpBarWidth = this.CARD_IMAGE_WIDTH;
    const hpBarY = this.CARD_IMAGE_Y + this.CARD_IMAGE_HEIGHT / 2 - hpBarHeight / 2 - 5;

    this.hpBar = this.scene.add.rectangle(
      0,
      hpBarY,
      hpBarWidth,
      hpBarHeight,
      0x000000,
      0.8
    );
    this.hpBar.setOrigin(0.5);
    this.hpBar.setVisible(false);

    this.hpText = this.scene.add.text(0, hpBarY, `HP ${this._HP}`, {
      fontSize: "20px",
      fontFamily: FONTS.NUMBERS,
      color: "#ffffff",
      fontStyle: "bold",
    });
    this.hpText.setOrigin(0.5);
    this.hpText.setVisible(false);

    // Add all elements to container (layer order matters - first is bottom)
    this.add([
      this.faceDownImage, // Card back (bottom layer)
      this.faceUpImage, // Card face image (below frame)
      this.frameImage, // Card frame with transparent center (overlays face image)
      this.rankIcon, // Rank badge on top left
      this.modifierIcon, // Specialty badge on top right
      this.hpBar!, // HP bar on top of card image
      this.hpText!, // HP text on top of HP bar
    ]);
    this.add(this.glowOverlay); // Glow on top

    // Initially show face down
    this.setFaceDown();
  }

  /**
   * Get icon positioning and sizing for a display state
   */
  private getIconLayout(state: CardDisplayState): {
    iconSize: number;
    badgeY: number;
    rankIconX: number;
    modifierIconX: number;
  } {
    const dimensions = CardDimensions[state];
    const width = dimensions.width;

    switch (state) {
      case "normal":
        return {
          iconSize: 40,
          badgeY: this.CARD_IMAGE_Y - this.CARD_IMAGE_HEIGHT / 2 + 10,
          rankIconX: -width / 2 + 25,
          modifierIconX: width / 2 - 20,
        };
      case "stocked":
        return {
          iconSize: 20,
          badgeY: this.CARD_IMAGE_Y - this.CARD_IMAGE_HEIGHT / 2 + 32,
          rankIconX: -width / 2 + 10,
          modifierIconX: width / 2 - 10,
        };
      case "pilled":
        return {
          iconSize: 15,
          badgeY: this.CARD_IMAGE_Y - this.CARD_IMAGE_HEIGHT / 2 + 25,
          rankIconX: -width / 2 + 10,
          modifierIconX: width / 2 - 8,
        };
    }
  }

  /**
   * Get frame image path based on card type
   */
  private getFramePath(): string {
    // Map card type to frame assets
    switch (this._cardType) {
      case "Fire":
        return "assets/card-frames/card-fire.png";
      case "Ice":
        return "assets/card-frames/card-ice.png";
      case "Nature":
        return "assets/card-frames/card-nature.png";
      case "Darkness":
        return "assets/card-frames/card-darkness.png";
      case "Rare":
        return "assets/card-frames/card-rare.png";
      case "Option":
        return "assets/card-frames/card-option.png";
      default:
        return "assets/card-frames/card-fire.png";
    }
  }

  /**
   * Get modifier icon path based on card icon property
   * None type shows no modifier icon
   */
  private getIconPath(): string | null {
    switch (this._cardIcon) {
      case "Fire":
        return "assets/icons/icon-fire.svg";
      case "Ice":
        return "assets/icons/icon-ice.svg";
      case "Nature":
        return "assets/icons/icon-nature.svg";
      case "Darkness":
        return "assets/icons/icon-darkness.svg";
      case "Rare":
        return "assets/icons/icon-rare.svg";
      case "Digivolve":
        return "assets/icons/icon-digivolve.svg";
      case "Option":
        return "assets/icons/icon-option.svg";
      case "None":
        return null; // None type shows no modifier icon
      default:
        return "assets/icons/icon-fire.svg";
    }
  }

  /**
   * Update frame when card type changes
   */
  private updateFrame(): void {
    const framePath = this.getFramePath();
    if (this.frameImage && this.scene.textures.exists(framePath)) {
      this.frameImage.setTexture(framePath);
      console.log(`✅ Updated card frame to: ${framePath}`);
    } else {
      console.error(`❌ Frame texture not found: ${framePath}`);
    }
  }

  /**
   * Update modifier icon when card icon property changes
   */
  private updateIcon(): void {
    const iconPath = this.getIconPath();
    // Only show if face up, visibility enabled, and icon exists (will be scaled in non-normal states)
    const shouldShow = this.isFaceUp && this._iconVisible && iconPath !== null;

    if (iconPath && this.scene.textures.exists(iconPath)) {
      this.modifierIcon.setTexture(iconPath);
      this.modifierIcon.setAlpha(shouldShow ? 1 : 0);
      console.log(
        `✅ Updated modifier icon to: ${iconPath}, visible: ${shouldShow}`
      );
    } else if (iconPath === null) {
      // None type - hide modifier icon
      this.modifierIcon.setAlpha(0);
      console.log(`✅ Modifier icon hidden for None type`);
    } else {
      console.error(`❌ Icon texture not found: ${iconPath}`);
    }
  }

  /**
   * Get icon path for card rank
   * Returns null for "None" rank (no badge shown)
   */
  private getRankIconPath(rank: CardRank): string | null {
    const rankMap: Record<CardRank, string | null> = {
      R: "assets/icons/badge-r.svg",
      C: "assets/icons/badge-c.svg",
      U: "assets/icons/badge-u.svg",
      A: "assets/icons/badge-a.svg",
      Rp: "assets/icons/badge-rp.svg",
      None: null, // No badge for None rank
    };
    return rankMap[rank];
  }

  /**
   * Update rank icon when card rank changes
   */
  private updateRankIcon(): void {
    const rankPath = this.getRankIconPath(this._cardRank);
    // Only show if face up, visibility enabled, and rank exists (will be scaled in non-normal states)
    const shouldShow =
      this.isFaceUp && this._rankIconVisible && rankPath !== null;

    if (rankPath && this.scene.textures.exists(rankPath)) {
      this.rankIcon.setTexture(rankPath);
      this.rankIcon.setAlpha(shouldShow ? 1 : 0);
      console.log(
        `✅ Updated rank icon to: ${rankPath}, visible: ${shouldShow}`
      );
    } else if (rankPath === null) {
      // None rank - hide rank icon
      this.rankIcon.setAlpha(0);
      console.log(`✅ Rank icon hidden for None rank`);
    } else {
      console.error(`❌ Rank texture not found: ${rankPath}`);
    }
  }

  /**
   * Update face image based on card ID
   */
  private updateFaceImage(): void {
    const facePath = `assets/cards/${this._cardId}.png`;
    console.log(`🔵 [Card] updateFaceImage called, path: ${facePath}`);
    console.log(`🔵 [Card] faceUpImage exists:`, !!this.faceUpImage);
    console.log(
      `🔵 [Card] Texture exists:`,
      this.scene.textures.exists(facePath)
    );
    console.log(
      `🔵 [Card] Available textures:`,
      this.scene.textures.getTextureKeys().filter((k) => k.includes("cards"))
    );

    // Check if texture exists before setting
    if (this.scene.textures.exists(facePath)) {
      this.faceUpImage.setTexture(facePath);
      console.log(`✅ Updated card face to: ${facePath}`);
    } else {
      console.error(`❌ Texture not found: ${facePath}`);
    }
  }

  /**
   * Update HP display visibility based on conditions
   * Only shows when: displayHP=true AND isFaceUp=true AND displayState="normal"
   * Note: Does not update HP value - use setHP() for that
   */
  private updateHPDisplay(): void {
    if (!this.hpBar || !this.hpText) return;

    const shouldShow =
      this._displayHP && this.isFaceUp && this.currentDisplayState === "normal";

    this.hpBar.setVisible(shouldShow);
    this.hpText.setVisible(shouldShow);

    if (shouldShow) {
      console.log(`✅ HP display shown`);
    } else {
      console.log(`✅ HP display hidden`);
    }
  }

  /**
   * Set whether HP should be displayed
   * @param display - Whether to show HP bar
   */
  public setDisplayHP(display: boolean): void {
    this._displayHP = display;
    this.updateHPDisplay();
  }

  /**
   * Set HP value with animated counting
   * @param hp - HP value to display
   */
  public setHP(hp: number): void {
    this._HP = hp;

    if (!this.hpText) return;

    // Cancel any existing HP animation
    if (this.hpTween) {
      this.hpTween.stop();
      this.hpTween.remove();
    }

    // Animate from current displayed value to new value
    this.hpTween = this.scene.tweens.add({
      targets: this,
      currentDisplayedHP: hp,
      duration: 500,
      ease: "Power2",
      onUpdate: () => {
        // Update text with current integer value
        const displayValue = Math.floor(this.currentDisplayedHP);
        this.hpText!.setText(`HP ${displayValue}`);
      },
      onComplete: () => {
        // Ensure final value is exact
        this.hpText!.setText(`HP ${this._HP}`);
        this.currentDisplayedHP = this._HP;
      },
    });
  }

  /**
   * Get current HP value
   */
  public getHP(): number {
    return this._HP;
  }

  /**
   * Create pulsing glow border effect
   */
  private createHighlightGlow(): void {
    // Create a glowing rectangle border
    this.highlightGlow = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth + 10,
      this.cardHeight + 10
    );
    this.highlightGlow.setStrokeStyle(4, 0xffff66, 0.8);
    this.highlightGlow.setBlendMode(Phaser.BlendModes.ADD);
    this.highlightGlow.setVisible(false);

    this.add(this.highlightGlow);
  }

  private createReflectionOverlay(): void {
    // Create shine bar (white, tilted) - wider to cover diagonal
    this.reflectionOverlay = this.scene.add.graphics();

    // Draw gradient shine bar
    this.reflectionOverlay.fillGradientStyle(
      0xffffff,
      0xffffff,
      0xffffff,
      0xffffff,
      0,
      0.8,
      0.8,
      0
    );
    this.reflectionOverlay.fillRect(
      -this.cardWidth,
      -20,
      this.cardWidth * 2,
      40
    );

    this.reflectionOverlay.setAngle(-45); // Tilt diagonally
    this.reflectionOverlay.setAlpha(0);
    this.reflectionOverlay.setBlendMode(Phaser.BlendModes.ADD);

    // IMPORTANT: Create bitmap mask so shine doesn't spill outside card
    // Use faceUpImage as the mask shape
    const mask = this.faceUpImage.createBitmapMask();
    this.reflectionOverlay.setMask(mask);

    this.add(this.reflectionOverlay);
  }

  private setupInteraction(): void {
    // Make the container interactive
    this.setSize(this.cardWidth, this.cardHeight);
    this.setInteractive({ useHandCursor: true });

    // Highlight on hover
    this.on("pointerover", () => {
      this.setHighlight(true);

      // Emit event for BattleBoard integration (CardInfo display)
      if (this.unique_id) {
        BattleBoardEventBus.emit("card:hovered", {
          unique_id: this.unique_id,
        });
      }
    });

    this.on("pointerout", () => {
      this.setHighlight(false);

      // Emit event for BattleBoard integration (hide CardInfo)
      if (this.unique_id) {
        BattleBoardEventBus.emit("card:unhovered", {});
      }
    });

    // Note: Click-to-flip disabled
    // - Players should not manually flip cards (game logic controls this)
    // - Highlight pulsing glow indicates hover/selection
  }

  /**
   * Flip the card with animation
   * Handles rotated states correctly by choosing appropriate scale axis
   */
  public flip(): void {
    console.log(
      `[Card] flip() called, isTweening: ${this.scene.tweens.isTweening(this)}`
    );

    // Prevent multiple flips at once
    if (this.scene.tweens.isTweening(this)) {
      console.log(`[Card] flip() BLOCKED - card is already tweening`);
      return;
    }

    // Always use scaleX for flipping
    // For normal cards (0°): scaleX creates left-right flip
    // For pilled cards (-90°): scaleX creates top-bottom flip (because X axis is rotated vertical)
    const scaleAxis = "scaleX";

    console.log(
      `🔄 [Card] Flipping card in ${this.currentDisplayState} state, rotation: ${this.angle}°, using ${scaleAxis}`
    );
    console.log(
      `🔄 [Card] Current scale before flip: scaleX=${this.scaleX}, scaleY=${this.scaleY}`
    );

    // Flip animation using appropriate scale axis
    this.scene.tweens.add({
      targets: this,
      [scaleAxis]: 0,
      duration: 300, // Slower for visibility
      ease: "Power2",
      onStart: () => {
        console.log(`🔄 [Card] Shrink animation STARTED`);
      },
      onComplete: () => {
        console.log(
          `🔄 [Card] Shrink COMPLETE, toggling face from ${
            this.isFaceUp ? "up" : "down"
          } to ${!this.isFaceUp ? "up" : "down"}`
        );

        // Toggle face
        this.isFaceUp = !this.isFaceUp;

        if (this.isFaceUp) {
          this.setFaceUp();
        } else {
          this.setFaceDown();
        }

        // Scale back to normal
        this.scene.tweens.add({
          targets: this,
          [scaleAxis]: 1,
          duration: 300, // Slower for visibility
          ease: "Power2",
          onStart: () => {
            console.log(`🔄 [Card] Expand animation STARTED`);
          },
          onComplete: () => {
            console.log(`🔄 [Card] Flip animation COMPLETE!`);
          },
        });
      },
    });
  }

  /**
   * Show face up side
   */
  private setFaceUp(): void {
    this.faceDownImage.setVisible(false);
    this.frameImage.setVisible(true); // Show card type frame
    this.faceUpImage.setVisible(true);

    // IMPORTANT: Update card image dimensions to match current display state
    // This ensures the image is properly sized after flipping
    const imageDimensions = CardImageDimensions[this.currentDisplayState];
    this.faceUpImage.setDisplaySize(imageDimensions.width, imageDimensions.height);

    // Icons visible when face up (will be scaled down in non-normal states)
    // Respect visibility state for icons
    this.rankIcon.setAlpha(
      this._rankIconVisible && this.getRankIconPath(this._cardRank) !== null
        ? 1
        : 0
    );
    this.modifierIcon.setAlpha(
      this._iconVisible && this.getIconPath() !== null ? 1 : 0
    );

    // Update HP display
    this.updateHPDisplay();
  }

  /**
   * Show face down side
   */
  private setFaceDown(): void {
    this.faceUpImage.setVisible(false);
    this.frameImage.setVisible(false); // Hide card type frame
    this.rankIcon.setAlpha(0);
    this.modifierIcon.setAlpha(0);
    this.faceDownImage.setVisible(true);

    // IMPORTANT: Update face down image dimensions to match current display state
    // Face down image uses the same frame dimensions as the card
    const dimensions = CardDimensions[this.currentDisplayState];
    this.faceDownImage.setDisplaySize(dimensions.width, dimensions.height);

    // Turn off HP display flag when flipping face down
    if (this._displayHP) {
      this._displayHP = false;
      console.log(`✅ HP display flag turned off due to flip to face down`);
    }

    // Update HP display (will hide when face down)
    this.updateHPDisplay();
  }

  /**
   * Check if card is face up
   */
  public isFaceUpState(): boolean {
    return this.isFaceUp;
  }

  /**
   * Force card to face up
   */
  public showFaceUp(): void {
    if (!this.isFaceUp) {
      this.flip();
    }
  }

  /**
   * Force card to face down
   */
  public showFaceDown(): void {
    if (this.isFaceUp) {
      this.flip();
    }
  }

  /**
   * Set card display state (normal, stocked, pilled)
   * Updates dimensions and rotation to match the state
   * @param state - Display state to set
   * @param animate - Whether to animate the transition (default: false)
   * @param duration - Animation duration in ms (default: 300)
   */
  public setDisplayState(
    state: CardDisplayState,
    animate: boolean = false,
    duration: number = 300
  ): void {
    if (this.currentDisplayState === state) {
      return; // Already in this state
    }

    console.log(
      `🎴 [Card] Changing display state: ${this.currentDisplayState} → ${state}`
    );

    // Turn off HP display flag if changing to non-normal state
    if (state !== "normal" && this._displayHP) {
      this._displayHP = false;
      console.log(`✅ HP display flag turned off due to state change to ${state}`);
    }

    const dimensions = CardDimensions[state];
    const newWidth = dimensions.width;
    const newHeight = dimensions.height;
    const newRotation = dimensions.rotation;

    // Get explicit card face image dimensions for this state
    const imageDimensions = CardImageDimensions[state];
    const newCardImageWidth = imageDimensions.width;
    const newCardImageHeight = imageDimensions.height;

    // Icons visible when face up
    const showIcons = this.isFaceUp;

    // Get icon layout for the new state
    const {
      iconSize: newIconSize,
      badgeY,
      rankIconX,
      modifierIconX,
    } = this.getIconLayout(state);

    if (animate) {
      // Animate dimension changes
      // Note: We can't directly tween width/height, so we use display size
      this.scene.tweens.add({
        targets: this.faceDownImage,
        displayWidth: newWidth,
        displayHeight: newHeight,
        duration: duration,
        ease: "Power2",
      });

      // Animate frame image
      this.scene.tweens.add({
        targets: this.frameImage,
        displayWidth: newWidth,
        displayHeight: newHeight,
        duration: duration,
        ease: "Power2",
      });

      // Animate card face image scaling
      this.scene.tweens.add({
        targets: this.faceUpImage,
        displayWidth: newCardImageWidth,
        displayHeight: newCardImageHeight,
        duration: duration,
        ease: "Power2",
      });

      this.scene.tweens.add({
        targets: this.glowOverlay,
        displayWidth: newWidth,
        displayHeight: newHeight,
        duration: duration,
        ease: "Power2",
      });

      // Animate highlight glow dimensions
      if (this.highlightGlow) {
        this.scene.tweens.add({
          targets: this.highlightGlow,
          displayWidth: newWidth + 10,
          displayHeight: newHeight + 10,
          duration: duration,
          ease: "Power2",
        });
      }

      // Animate icon scaling and positioning
      this.scene.tweens.add({
        targets: this.rankIcon,
        x: rankIconX,
        y: badgeY,
        displayWidth: newIconSize,
        displayHeight: newIconSize,
        alpha: showIcons ? 1 : 0,
        duration: duration,
        ease: "Power2",
      });

      this.scene.tweens.add({
        targets: this.modifierIcon,
        x: modifierIconX,
        y: badgeY,
        displayWidth: newIconSize,
        displayHeight: newIconSize,
        alpha: showIcons ? 1 : 0,
        duration: duration,
        ease: "Power2",
      });

      // Tween rotation
      this.scene.tweens.add({
        targets: this,
        angle: newRotation,
        duration: duration,
        ease: "Power2",
      });
    } else {
      // Immediate update
      this.faceDownImage.setDisplaySize(newWidth, newHeight);
      this.frameImage.setDisplaySize(newWidth, newHeight);
      this.faceUpImage.setDisplaySize(newCardImageWidth, newCardImageHeight);
      this.glowOverlay.setDisplaySize(newWidth, newHeight);

      // Update highlight glow dimensions
      if (this.highlightGlow) {
        this.highlightGlow.setDisplaySize(newWidth + 10, newHeight + 10);
      }

      // Update icon positions, sizes, and visibility
      this.rankIcon.setPosition(rankIconX, badgeY);
      this.rankIcon.setDisplaySize(newIconSize, newIconSize);
      this.rankIcon.setAlpha(showIcons ? 1 : 0);

      this.modifierIcon.setPosition(modifierIconX, badgeY);
      this.modifierIcon.setDisplaySize(newIconSize, newIconSize);
      this.modifierIcon.setAlpha(showIcons ? 1 : 0);

      // Update rotation
      this.setAngle(newRotation);
    }

    // Update internal state
    this.cardWidth = newWidth;
    this.cardHeight = newHeight;
    this.currentDisplayState = state;

    // Update HP display (will hide if not in "normal" state)
    this.updateHPDisplay();

    console.log(
      `✅ [Card] Display state updated to ${state} (${newWidth}x${newHeight}, ${newRotation}°), card image: ${newCardImageWidth}x${newCardImageHeight}, icons: ${newIconSize}px at (${rankIconX}, ${badgeY}), (${modifierIconX}, ${badgeY})`
    );
  }

  /**
   * Get current display state
   */
  public getDisplayState(): CardDisplayState {
    return this.currentDisplayState;
  }

  /**
   * Move card to position with rotation and size
   * @param position - Target position {x, y}
   * @param rotation - Rotation in degrees (typically 0, 90, -90, or 180)
   * @param size - Scale size (0.5 for half, 1 for full)
   * @param duration - Animation duration in milliseconds (default: 300)
   */
  public move(
    position: { x: number; y: number },
    rotation: number,
    size: number,
    duration: number = 300
  ): void {
    // Prevent movement if already tweening
    if (this.scene.tweens.isTweening(this)) {
      return;
    }

    // Linear movement to position with rotation and scale
    this.scene.tweens.add({
      targets: this,
      x: position.x,
      y: position.y,
      angle: rotation,
      scale: size,
      duration: duration,
      ease: "Power2",
      onUpdate: () => {
        // Update badge position if it exists
        this.updateBadgePosition();
      },
    });
  }

  /**
   * Unified card transition method - handles move, flip, and state change
   * All parameters are optional - only animates what changes
   * @param targetPosition - Destination {x, y} (optional, defaults to current position)
   * @param targetState - Target display state (optional, defaults to current state)
   * @param targetFaceUp - Whether card should be face up (optional, defaults to current face)
   * @param duration - Animation duration in ms (optional, defaults to MOVE_FLIP_DURATION)
   */
  public transition(
    targetPosition?: { x: number; y: number },
    targetState?: CardDisplayState,
    targetFaceUp?: boolean,
    duration: number = 0
  ): void {
    if (!duration) {
      duration = MOVE_FLIP_DURATION;
    }

    // Use current values if not provided
    const position = targetPosition ?? { x: this.x, y: this.y };
    const state = targetState ?? this.currentDisplayState;
    const faceUp = targetFaceUp ?? this.isFaceUp;

    // Prevent movement if already tweening
    if (this.scene.tweens.isTweening(this)) {
      console.log("[Card] moveWithFlip() BLOCKED - card is already tweening");
      return;
    }

    console.log(
      `🎴 [Card] moveWithFlip: ${this.currentDisplayState} ${
        this.isFaceUp ? "faceUp" : "faceDown"
      } → ${state} ${faceUp ? "faceUp" : "faceDown"}`
    );

    // Get target dimensions for the new state
    const targetDimensions = CardDimensions[state];
    const targetImageDimensions = CardImageDimensions[state];
    const targetRotation = state === "pilled" ? -90 : 0;

    // Get icon layout for target state
    const {
      iconSize: targetIconSize,
      badgeY: targetBadgeY,
      rankIconX: targetRankIconX,
      modifierIconX: targetModifierIconX,
    } = this.getIconLayout(state);

    // Check if we need to flip
    const needsFlip = this.isFaceUp !== faceUp;

    if (needsFlip) {
      // WITH FLIP: Two-phase animation (shrink, flip, expand)
      const shrinkDuration = duration / 2;

      // Phase 1: Shrink while moving and rotating
      this.scene.tweens.add({
        targets: this,
        x: position.x,
        y: position.y,
        angle: targetRotation,
        scaleX: 0, // Shrink to 0 for flip effect
        duration: shrinkDuration,
        ease: "Power2",
        onUpdate: () => {
          this.updateBadgePosition();
        },
        onComplete: () => {
          // At midpoint, flip face
          this.isFaceUp = faceUp;
          if (this.isFaceUp) {
            this.setFaceUp();
          } else {
            this.setFaceDown();
          }

          // Update dimensions for new state
          this.currentDisplayState = state;
          this.cardWidth = targetDimensions.width;
          this.cardHeight = targetDimensions.height;

          // Update card back dimensions
          this.faceDownImage.setDisplaySize(
            targetDimensions.width,
            targetDimensions.height
          );

          // Update face image dimensions
          this.faceUpImage.setDisplaySize(
            targetImageDimensions.width,
            targetImageDimensions.height
          );

          // Update frame dimensions
          this.frameImage.setDisplaySize(
            targetDimensions.width,
            targetDimensions.height
          );

          // Update icon positions and sizes
          this.rankIcon.setPosition(targetRankIconX, targetBadgeY);
          this.rankIcon.setDisplaySize(targetIconSize, targetIconSize);
          this.modifierIcon.setPosition(targetModifierIconX, targetBadgeY);
          this.modifierIcon.setDisplaySize(targetIconSize, targetIconSize);

          // Phase 2: Expand back
          this.scene.tweens.add({
            targets: this,
            scaleX: 1,
            duration: shrinkDuration,
            ease: "Power2",
            onUpdate: () => {
              this.updateBadgePosition();
            },
            onComplete: () => {
              console.log(
                `🎴 [Card] moveWithFlip complete: ${this.currentDisplayState} ${
                  this.isFaceUp ? "faceUp" : "faceDown"
                }`
              );
            },
          });
        },
      });
    } else {
      // NO FLIP: Just move and change state without flip animation
      console.log(`🎴 [Card] No flip needed, just moving and changing state`);

      // Update dimensions immediately
      this.currentDisplayState = state;
      this.cardWidth = targetDimensions.width;
      this.cardHeight = targetDimensions.height;

      // Update card back dimensions
      this.faceDownImage.setDisplaySize(
        targetDimensions.width,
        targetDimensions.height
      );

      // Update face image dimensions
      this.faceUpImage.setDisplaySize(
        targetImageDimensions.width,
        targetImageDimensions.height
      );

      // Update frame dimensions
      this.frameImage.setDisplaySize(
        targetDimensions.width,
        targetDimensions.height
      );

      // Update icon positions and sizes
      this.rankIcon.setPosition(targetRankIconX, targetBadgeY);
      this.rankIcon.setDisplaySize(targetIconSize, targetIconSize);
      this.modifierIcon.setPosition(targetModifierIconX, targetBadgeY);
      this.modifierIcon.setDisplaySize(targetIconSize, targetIconSize);

      // Then animate just move and rotation (no scaleX change)
      this.scene.tweens.add({
        targets: this,
        x: position.x,
        y: position.y,
        angle: targetRotation,
        duration: duration,
        ease: "Power2",
        onUpdate: () => {
          this.updateBadgePosition();
        },
        onComplete: () => {
          console.log(
            `🎴 [Card] transition complete: ${this.currentDisplayState} ${
              this.isFaceUp ? "faceUp" : "faceDown"
            }`
          );
        },
      });
    }
  }

  /**
   * @deprecated Use transition() instead - kept for backward compatibility with EventBus
   */
  public moveWithFlip(
    targetPosition?: { x: number; y: number },
    targetState?: CardDisplayState,
    targetFaceUp?: boolean,
    duration: number = 0
  ): void {
    return this.transition(targetPosition, targetState, targetFaceUp, duration);
  }

  /**
   * Update badge position to stay at visual top of card
   */
  private updateBadgePosition(): void {
    if (!this.badgeImage) return;

    const matrix = this.getWorldTransformMatrix();
    const worldX = matrix.tx;
    const worldY = matrix.ty;
    const rotation = this.angle;

    // Badge always appears at screen top (visually highest), not following card rotation
    // Adjust offset based on rotation: when rotated 90°/-90°, use cardWidth instead of cardHeight
    const normalizedAngle = Math.abs(rotation) % 180;
    const isRotated90 = normalizedAngle > 45 && normalizedAngle < 135;
    const offsetDistance =
      (isRotated90 ? this.cardWidth / 2 : this.cardHeight / 2) * this.scale +
      20;

    // Always offset upward in screen space (negative Y), centered horizontally
    const badgeX = worldX;
    const badgeY = worldY - offsetDistance;

    // Update badge position
    this.badgeImage.x = badgeX;

    // Update base Y for bounce animation (stop and restart bounce)
    if (this.badgeBounceTween) {
      this.badgeBounceTween.stop();
      this.badgeBounceTween = this.scene.tweens.add({
        targets: this.badgeImage,
        y: badgeY - 10,
        duration: 500,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
      });
    } else {
      this.badgeImage.y = badgeY;
    }
  }

  /**
   * Show or hide the pulsing glow highlight
   * @param show - Whether to show the highlight
   */
  public setHighlight(show: boolean): void {
    this.highlightActive = show;

    if (!this.highlightGlow) return;

    if (show) {
      // Show and start pulsing animation
      this.highlightGlow.setVisible(true);

      // Stop existing tween if any
      if (this.highlightTween) {
        this.highlightTween.stop();
      }

      // Pulse animation: alpha from 0.4 to 1.0
      this.highlightTween = this.scene.tweens.add({
        targets: this.highlightGlow,
        alpha: { from: 0.4, to: 1 },
        duration: 400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    } else {
      // Hide and stop animation
      if (this.highlightTween) {
        this.highlightTween.stop();
        this.highlightTween = undefined;
      }
      this.highlightGlow.setVisible(false);
    }
  }

  /**
   * Set card data from CardData object
   * @param cardData - Card data containing number, type, specialty, etc.
   */
  public setCardData(cardData: CardData): void {
    // Set card ID (number)
    this._cardId = cardData.number;

    this._cardType =
      cardData.type === "option" ? "Option" : (cardData.specialty as CardType);

    this._cardIcon = isDigivolveOptionCard(cardData.number)
      ? "Digivolve"
      : cardData.type === "option"
      ? "Option"
      : (cardData.specialty as CardIcon);

    this._cardRank =
      cardData.type === "option"
        ? "None"
        : cardData.isPartner
        ? "Rp"
        : (cardData.level as CardRank);

    // Set HP from card data
    this._HP = cardData.hp;

    // Update the face image to show the new card
    this.updateFaceImage();
    this.updateFrame();
    this.updateRankIcon();
    this.updateIcon();
    this.updateHPDisplay();
  }

  /**
   * Set the badge type to display using SVG icons
   * @param type - Badge type: "ok", "half", "quarter", or null to hide
   * @param duration - How long to show the badge in ms (0 = infinite, default: 0)
   */
  public setBadge(
    type: "ok" | "half" | "quarter" | null,
    duration: number = 0
  ): void {
    // Remove existing badge and stop bounce animation
    if (this.badgeBounceTween) {
      this.badgeBounceTween.stop();
      this.badgeBounceTween = undefined;
    }
    if (this.badgeImage) {
      this.badgeImage.destroy();
      this.badgeImage = undefined;
    }

    // If null, just hide and return
    if (type === null) {
      return;
    }

    // Get the SVG icon path
    const iconPath = `assets/icons/badge-select-${type}.svg`;

    // Get world position and calculate visual top position
    const matrix = this.getWorldTransformMatrix();
    const worldX = matrix.tx;
    const worldY = matrix.ty;
    const rotation = this.angle;

    // Badge always appears at screen top (visually highest), not following card rotation
    // Adjust offset based on rotation: when rotated 90°/-90°, use cardWidth instead of cardHeight
    const normalizedAngle = Math.abs(rotation) % 180;
    const isRotated90 = normalizedAngle > 45 && normalizedAngle < 135;
    const offsetDistance =
      (isRotated90 ? this.cardWidth / 2 : this.cardHeight / 2) * this.scale +
      20;

    // Always offset upward in screen space (negative Y), centered horizontally
    const badgeX = worldX;
    const badgeY = worldY - offsetDistance;

    // Create badge in world space (not in container, so it stays upright)
    this.badgeImage = this.scene.add.image(badgeX, badgeY, iconPath);
    this.badgeImage.setOrigin(0.5);
    this.badgeImage.setDisplaySize(60, 60);
    this.badgeImage.setDepth(2000); // Above card

    // Pop-in animation
    this.badgeImage.setScale(0);
    this.scene.tweens.add({
      targets: this.badgeImage,
      scale: 1,
      duration: 400,
      ease: "Elastic.easeOut",
      easeParams: [1.5, 0.5],
      onComplete: () => {
        // Start continuous bouncing animation after pop-in
        if (this.badgeImage) {
          this.badgeBounceTween = this.scene.tweens.add({
            targets: this.badgeImage,
            y: badgeY - 10, // Bounce up 10 pixels
            duration: 500,
            ease: "Sine.easeInOut",
            yoyo: true,
            repeat: -1, // Repeat forever
          });
        }

        // Auto-hide after duration if specified
        if (duration > 0) {
          this.scene.time.delayedCall(duration, () => {
            // Stop bounce animation
            if (this.badgeBounceTween) {
              this.badgeBounceTween.stop();
              this.badgeBounceTween = undefined;
            }

            if (this.badgeImage) {
              this.scene.tweens.add({
                targets: this.badgeImage,
                scale: 0,
                alpha: 0,
                duration: 200,
                ease: "Back.easeIn",
                onComplete: () => {
                  if (this.badgeImage) {
                    this.badgeImage.destroy();
                    this.badgeImage = undefined;
                  }
                },
              });
            }
          });
        }
      },
    });
  }

  /**
   * Start the glass reflection animation
   * @param interval - Random interval range in ms (default: 3000-8000)
   */
  public startReflectionEffect(
    interval: [number, number] = [3000, 8000]
  ): void {
    // Stop existing timer if any
    this.stopReflectionEffect();

    const triggerReflection = () => {
      // Only show reflection when face up
      if (!this.isFaceUp) {
        scheduleNext();
        return;
      }

      // Reset position to Top-Right (outside the card)
      this.reflectionOverlay.x = this.cardWidth;
      this.reflectionOverlay.y = -this.cardHeight;
      this.reflectionOverlay.setAlpha(0.6);

      // Animate the beam moving to Bottom-Left (sweeping across)
      this.scene.tweens.add({
        targets: this.reflectionOverlay,
        x: -this.cardWidth,
        y: this.cardHeight,
        alpha: 0.6, // Keep constant shine intensity
        duration: 800, // Speed of the "sweep"
        ease: "Power2",
        onComplete: () => {
          this.reflectionOverlay.setAlpha(0);
          scheduleNext();
        },
      });
    };

    const scheduleNext = () => {
      const delay = Phaser.Math.Between(interval[0], interval[1]);
      this.reflectionTimer = this.scene.time.delayedCall(
        delay,
        triggerReflection
      );
    };

    // Start the cycle
    scheduleNext();
  }

  /**
   * Stop the glass reflection animation
   */
  public stopReflectionEffect(): void {
    if (this.reflectionTimer) {
      this.reflectionTimer.remove();
      this.reflectionTimer = undefined;
    }
    this.reflectionOverlay.setAlpha(0);
  }

  /**
   * Bright effect - cinematic world-space particles gathering to card center
   */
  public brightEffect(
    options: {
      particleCount?: number;
      spawnRadius?: number;
      particleDuration?: number;
      growEffect?: number;
      flashDuration?: number;
      direction?: "inward" | "outward";
      movement?: "linear" | "spiraled";
      text?: string;
    } = {}
  ): void {
    // Set default values
    const {
      particleCount = 200,
      spawnRadius = 100,
      particleDuration = 500,
      growEffect = 1.0,
      flashDuration = 100,
      direction = "inward",
      movement = "linear",
      text = "",
    } = options;
    const matrix = this.getWorldTransformMatrix();
    const worldX = matrix.tx;
    const worldY = matrix.ty;

    // 1. Create a temporary VFX Container (The Ghost)
    const vfxContainer = this.scene.add.container(worldX, worldY);
    vfxContainer.setDepth(2001); // Above everything

    // 2. Create a "Bright Ghost" Rectangle (The core of the flash)
    const ghostRect = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth,
      this.cardHeight,
      0xffffff
    );
    ghostRect.setOrigin(0.5);
    ghostRect.setAlpha(0);
    vfxContainer.add(ghostRect);

    // 3. Create the Particles (Relative to the Ghost)
    // Calculate speed and movement based on direction
    const speedMin = direction === "inward" ? 250 : -250;
    const speedMax = direction === "inward" ? 450 : -450;

    const emitterConfig: any = {
      lifespan: { min: particleDuration * 0.8, max: particleDuration * 1.2 },
      speed: { min: speedMin, max: speedMax },
      scale: { start: 1.5, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: "ADD",
      emitting: false,
      angle: { min: 0, max: 360 },
      rotate: {
        onEmit: (particle: any) => {
          // Calculate angle based on direction
          const angle =
            direction === "inward"
              ? Phaser.Math.Angle.Between(particle.x, particle.y, 0, 0) // particle to center
              : Phaser.Math.Angle.Between(0, 0, particle.x, particle.y); // center to particle
          // Point needle in movement direction
          const baseAngle = Phaser.Math.RadToDeg(angle) + 90;
          return baseAngle;
        },
      },
    };

    // Add movement configuration
    if (direction === "inward") {
      emitterConfig.moveToX = 0;
      emitterConfig.moveToY = 0;
    }

    // Add spiraled movement
    if (movement === "spiraled") {
      emitterConfig.radial = true;
      emitterConfig.gravityX = 0;
      emitterConfig.gravityY = 0;
      // Add angular velocity for spiral
      emitterConfig.rotate = {
        onEmit: (particle: any) => {
          const angle =
            direction === "inward"
              ? Phaser.Math.Angle.Between(particle.x, particle.y, 0, 0)
              : Phaser.Math.Angle.Between(0, 0, particle.x, particle.y);
          const baseAngle = Phaser.Math.RadToDeg(angle) + 90;
          return baseAngle;
        },
        onUpdate: (particle: any) => {
          // Add rotation over time for spiral effect
          return particle.angle + (direction === "inward" ? 2 : -2);
        },
      };
    }

    const emitter = this.scene.add.particles(
      0,
      0,
      "lightNeedle",
      emitterConfig
    );
    vfxContainer.add(emitter);

    // 4. Define Spawn Zone (Relative to vfxContainer)
    const spawnCircle = new Phaser.Geom.Circle(0, 0, spawnRadius);
    emitter.addEmitZone({
      type: "edge",
      source: spawnCircle,
      quantity: particleCount,
    });

    // 5. Execute Part 1: Gathering
    emitter.explode(particleCount);

    // 6. Execute Part 2: The Card Flash (Impact)
    this.scene.time.delayedCall(450, () => {
      // Create text if provided (before flash)
      let effectText: Phaser.GameObjects.Text | null = null;
      if (text) {
        effectText = this.scene.add.text(0, 0, text, {
          fontSize: "20px",
          fontFamily: "Arial",
          color: "#ffffff",
          fontStyle: "bold",
          stroke: "#000000",
          strokeThickness: 4,
          align: "center",
        });
        effectText.setOrigin(0.5);
        effectText.setAlpha(0);
        vfxContainer.add(effectText);

        // Fade in text simultaneously with flash
        this.scene.tweens.add({
          targets: effectText,
          alpha: 1,
          duration: flashDuration,
          ease: "Power2",
        });
      }

      // Make the ghost card pulse and flash
      this.scene.tweens.add({
        targets: vfxContainer,
        scale: growEffect, // Sudden grow
        duration: flashDuration,
        yoyo: true,
        ease: "Back.easeOut",
      });

      this.scene.tweens.add({
        targets: ghostRect,
        alpha: 1, // Full white flash
        duration: flashDuration / 2,
        onComplete: () => {
          // Slow fade out of the white ghost
          this.scene.tweens.add({
            targets: ghostRect,
            alpha: 0,
            duration: 800,
            ease: "Expo.easeOut",
          });

          // Fade out text simultaneously if it exists
          if (effectText) {
            this.scene.tweens.add({
              targets: effectText,
              alpha: 0,
              duration: 800,
              ease: "Power2",
              onComplete: () => {
                // Clean up everything
                vfxContainer.destroy();
              },
            });
          } else {
            // Clean up after ghost fade completes
            this.scene.time.delayedCall(800, () => {
              vfxContainer.destroy();
            });
          }
        },
      });
    });
  }
}
