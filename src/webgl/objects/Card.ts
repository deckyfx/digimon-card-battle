import Phaser from "phaser";
import { EventBus } from "../EventBus";

/**
 * Card types enum
 */
export type CardType = "R" | "C" | "U" | "A" | "Rp" | "Up";

/**
 * Card specialty enum
 */
export type CardSpecialty = "Fire" | "Ice" | "Nature" | "Darkness" | "Rare";

/**
 * Predefined border colors for cards
 */
export const BorderColors = {
  Fire: 0xdd3333,      // Red
  Ice: 0x3388dd,       // Blue
  Nature: 0x33aa33,    // Green
  Darkness: 0x222222,  // Very dark gray
  Rare: 0xffdd44,      // Bright yellow
  Option: 0x888888,    // Gray (for Option cards)
  Digivolve: 0xddaa33, // Gold (for Digivolve cards)
} as const;

/**
 * Card Object
 * Represents a playable card with face up/down states and flip animation
 */
export class Card extends Phaser.GameObjects.Container {
  private cardWidth = 140;
  private cardHeight = this.cardWidth * 1.25; // Auto-calculated: 4:5 ratio (width * 5/4)
  private isFaceUp = false;

  // Card properties
  private _cardId: string = "002";
  private _cardType: CardType = "R";
  private _borderColor: number = BorderColors.Fire; // Default to Fire red
  private _typeIconVisible: boolean = true; // Track type icon visibility
  private _specialtyIconVisible: boolean = true; // Track specialty icon visibility

  // Visual elements
  private faceUpImage!: Phaser.GameObjects.Image;
  private faceDownImage!: Phaser.GameObjects.Image;
  private borderRect!: Phaser.GameObjects.Rectangle;
  private typeIcon!: Phaser.GameObjects.Image;
  private specialtyIcon!: Phaser.GameObjects.Image;
  private glowOverlay!: Phaser.GameObjects.Rectangle;
  private highlightActive: boolean = false;
  private highlightGlow?: Phaser.GameObjects.Rectangle;
  private highlightTween?: Phaser.Tweens.Tween;
  private reflectionOverlay!: Phaser.GameObjects.Graphics;
  private reflectionTimer?: Phaser.Time.TimerEvent;
  private badgeImage?: Phaser.GameObjects.Image;
  private badgeBounceTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);

    this.createParticleTexture();
    this.createCard();
    this.createHighlightGlow();
    this.createReflectionOverlay();
    this.setupInteraction();
    this.setupEventBusListeners();

    scene.add.existing(this);
  }

  /**
   * SINGLETON EVENT BUS: Listen to events from React (or anywhere)
   * This decouples React from Phaser - no timing issues!
   */
  private setupEventBusListeners(): void {
    console.log("🟡 [Card] Setting up EventBus listeners...");

    // Listen for card ID changes from React
    EventBus.on("card:setId", (value: string) => {
      console.log(`🟢 [Card] EventBus received - card:setId: ${value}`);
      // Pad numeric IDs to 3 digits
      const paddedId = /^\d+$/.test(value) ? value.padStart(3, "0") : value;
      console.log(`🟢 [Card] Padded ID: ${paddedId}`);
      this._cardId = paddedId;
      this.updateFaceImage();
    });

    // Listen for card type changes from React
    EventBus.on("card:setType", (value: CardType) => {
      console.log(`🟢 [Card] EventBus received - card:setType: ${value}`);
      this._cardType = value;
      this.updateTypeIcon();
    });

    // Listen for specialty icon changes from game logic
    EventBus.on("card:setSpecialtyIcon", (iconPath: string) => {
      console.log(`🟢 [Card] EventBus received - card:setSpecialtyIcon: ${iconPath}`);
      if (this.specialtyIcon && this.scene.textures.exists(iconPath)) {
        this.specialtyIcon.setTexture(iconPath);
        console.log(`✅ Updated specialty icon to: ${iconPath}`);
      } else {
        console.error(`❌ Texture not found: ${iconPath}`);
      }
    });

    // Listen for border color changes from game logic
    EventBus.on("card:setBorderColor", (color: number) => {
      console.log(`🟢 [Card] EventBus received - card:setBorderColor: ${color.toString(16)}`);
      this._borderColor = color;
      if (this.borderRect) {
        this.borderRect.setFillStyle(color);
      }
    });

    // Listen for type icon visibility changes
    EventBus.on("card:setTypeIconVisible", (visible: boolean) => {
      console.log(`🟢 [Card] EventBus received - card:setTypeIconVisible: ${visible}`);
      this._typeIconVisible = visible;
      if (this.typeIcon && this.isFaceUp) {
        this.typeIcon.setVisible(visible);
      }
    });

    // Listen for specialty icon visibility changes
    EventBus.on("card:setSpecialtyIconVisible", (visible: boolean) => {
      console.log(`🟢 [Card] EventBus received - card:setSpecialtyIconVisible: ${visible}`);
      this._specialtyIconVisible = visible;
      if (this.specialtyIcon && this.isFaceUp) {
        this.specialtyIcon.setVisible(visible);
      }
    });

    // Listen for card movement
    EventBus.on(
      "card:move",
      (data: {
        x: number;
        y: number;
        rotation: number;
        size: number;
        duration?: number;
      }) => {
        console.log(`🟢 [Card] EventBus received - card:move:`, data);
        this.move(
          { x: data.x, y: data.y },
          data.rotation,
          data.size,
          data.duration
        );
      }
    );

    // Listen for card flip
    EventBus.on("card:flip", () => {
      console.log(`🟢 [Card] EventBus received - card:flip`);
      this.flip();
    });

    // Listen for highlight toggle
    EventBus.on("card:toggleHighlight", () => {
      console.log(`🟢 [Card] EventBus received - card:toggleHighlight`);
      this.setHighlight(!this.highlightActive);
    });

    // Listen for badge changes
    EventBus.on(
      "card:setBadge",
      (data: { type: "ok" | "half" | "quarter" | null; duration?: number }) => {
        console.log(`🟢 [Card] EventBus received - card:setBadge:`, data);
        this.setBadge(data.type, data.duration);
      }
    );

    // Listen for reflection toggle
    EventBus.on("card:toggleReflection", () => {
      console.log(`🟢 [Card] EventBus received - card:toggleReflection`);
      const isRunning = this.reflectionTimer !== undefined;
      if (isRunning) {
        this.stopReflectionEffect();
      } else {
        this.startReflectionEffect([2000, 5000]);
      }
    });

    // Listen for bright effect
    EventBus.on("card:brightEffect", (options) => {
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

    // Border for face-up cards (color determined by game logic)
    this.borderRect = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth,
      this.cardHeight,
      this._borderColor
    );
    this.borderRect.setOrigin(0.5);

    // Face up image (card face) - maintain 1:1 aspect ratio with insets
    // Side borders: 4px each
    // Card: 140x175, Image: 132x132 (1:1 ratio)
    // Actual top/bottom space: (175 - 132) / 2 = 21.5px each
    const sideInset = 4;
    const imageSize = this.cardWidth - sideInset * 2; // 132px square (maintains 1:1 ratio)

    const facePath = `assets/cards/${this._cardId}.png`;
    this.faceUpImage = this.scene.add.image(0, 0, facePath);
    this.faceUpImage.setOrigin(0.5);
    this.faceUpImage.setDisplaySize(imageSize, imageSize); // Square, not stretched

    // Type icon (top left) - positioned to overlap with image, not border
    // Image starts at: -cardHeight/2 + topBorder
    const topBorder = (this.cardHeight - imageSize) / 2;
    const badgeY = -this.cardHeight / 2 + topBorder + 10; // 15px into the image area

    const typeIconPath = this.getTypeIconPath(this._cardType);
    this.typeIcon = this.scene.add.image(
      -this.cardWidth / 2 + 15,
      badgeY,
      typeIconPath
    );
    this.typeIcon.setOrigin(0.5);
    this.typeIcon.setDisplaySize(40, 40);

    // Specialty icon (top right) - same Y position as type icon
    // Default to Fire icon, game logic will update via EventBus
    const defaultSpecialtyIconPath = "assets/icons/specialty-fire.svg";
    this.specialtyIcon = this.scene.add.image(
      this.cardWidth / 2 - 20,
      badgeY,
      defaultSpecialtyIconPath
    );
    this.specialtyIcon.setOrigin(0.5);
    this.specialtyIcon.setDisplaySize(40, 40);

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

    // Add all elements to container (layer order matters)
    this.add([
      this.faceDownImage, // Card back
      this.borderRect, // Colored border (under face image)
      this.faceUpImage, // Card face image (1:1 ratio)
      this.typeIcon, // Type badge on top
      this.specialtyIcon, // Specialty badge on top
    ]);
    this.add(this.glowOverlay); // Glow on top

    // Initially show face down
    this.setFaceDown();
  }

  /**
   * Get icon path for card type
   */
  private getTypeIconPath(type: CardType): string {
    const typeMap: Record<CardType, string> = {
      R: "assets/icons/badge-r.svg",
      C: "assets/icons/badge-c.svg",
      U: "assets/icons/badge-digivolve.svg",
      A: "assets/icons/badge-option.svg",
      Rp: "assets/icons/badge-rp.svg",
      Up: "assets/icons/badge-digivolve.svg",
    };
    return typeMap[type];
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
   * Update type icon based on card type
   */
  private updateTypeIcon(): void {
    const typeIconPath = this.getTypeIconPath(this._cardType);
    console.log(`🔵 [Card] updateTypeIcon called, path: ${typeIconPath}`);

    // Check if texture exists before setting
    if (this.scene.textures.exists(typeIconPath)) {
      this.typeIcon.setTexture(typeIconPath);
      console.log(`✅ Updated type icon to: ${typeIconPath}`);
    } else {
      console.error(`❌ Texture not found: ${typeIconPath}`);
    }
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

    // Add click/tap handler
    this.on("pointerdown", () => {
      this.flip();
    });

    // Add hover effect
    this.on("pointerover", () => {
      this.scene.tweens.add({
        targets: this,
        y: this.y - 10,
        duration: 200,
        ease: "Power2",
      });
    });

    this.on("pointerout", () => {
      this.scene.tweens.add({
        targets: this,
        y: this.y + 10,
        duration: 200,
        ease: "Power2",
      });
    });
  }

  /**
   * Flip the card with animation
   */
  public flip(): void {
    // Prevent multiple flips at once
    if (this.scene.tweens.isTweening(this)) {
      return;
    }

    // Flip animation using scaleX
    this.scene.tweens.add({
      targets: this,
      scaleX: 0,
      duration: 150,
      ease: "Power2",
      onComplete: () => {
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
          scaleX: 1,
          duration: 150,
          ease: "Power2",
        });
      },
    });
  }

  /**
   * Show face up side
   */
  private setFaceUp(): void {
    this.faceDownImage.setVisible(false);
    this.borderRect.setVisible(true); // Show specialty border
    this.faceUpImage.setVisible(true);
    // Respect visibility state for icons
    this.typeIcon.setVisible(this._typeIconVisible);
    this.specialtyIcon.setVisible(this._specialtyIconVisible);
  }

  /**
   * Show face down side
   */
  private setFaceDown(): void {
    this.faceUpImage.setVisible(false);
    this.borderRect.setVisible(false); // Hide specialty border
    this.typeIcon.setVisible(false);
    this.specialtyIcon.setVisible(false);
    this.faceDownImage.setVisible(true);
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
          fontSize: "18px",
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
