import Phaser from "phaser";

/**
 * Card Object
 * Represents a playable card with face up/down states and flip animation
 */
export class Card extends Phaser.GameObjects.Container {
  private cardWidth = 120;
  private cardHeight = 180;
  private isFaceUp = false;

  private faceUpRect!: Phaser.GameObjects.Rectangle;
  private faceDownRect!: Phaser.GameObjects.Rectangle;
  private backText!: Phaser.GameObjects.Text;
  private frontText!: Phaser.GameObjects.Text;
  private statsText!: Phaser.GameObjects.Text;
  private glowOverlay!: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);

    this.createParticleTexture();
    this.createCard();
    this.setupInteraction();

    scene.add.existing(this);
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
    // Face down side (card back) - blue with pattern
    this.faceDownRect = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth,
      this.cardHeight,
      0x2c3e50
    );
    this.faceDownRect.setOrigin(0.5); // Center the origin
    this.faceDownRect.setStrokeStyle(3, 0x34495e);

    // Add pattern to card back
    this.backText = this.scene.add.text(0, 0, "DIGIMON", {
      fontSize: "16px",
      fontFamily: "Arial",
      color: "#34495e",
      fontStyle: "bold",
    });
    this.backText.setOrigin(0.5);

    // Face up side (card front) - red with info
    this.faceUpRect = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth,
      this.cardHeight,
      0xe74c3c
    );
    this.faceUpRect.setOrigin(0.5); // Center the origin
    this.faceUpRect.setStrokeStyle(3, 0xc0392b);

    // Add card info (placeholder)
    this.frontText = this.scene.add.text(0, -60, "Card Name", {
      fontSize: "14px",
      fontFamily: "Arial",
      color: "#ffffff",
      fontStyle: "bold",
    });
    this.frontText.setOrigin(0.5);

    this.statsText = this.scene.add.text(0, 0, "HP: 1000\nDP: 500", {
      fontSize: "12px",
      fontFamily: "Arial",
      color: "#ffffff",
      align: "center",
    });
    this.statsText.setOrigin(0.5);

    // Create glow overlay (white, initially invisible)
    this.glowOverlay = this.scene.add.rectangle(
      0,
      0,
      this.cardWidth,
      this.cardHeight,
      0xffffff,
      0
    );
    this.glowOverlay.setOrigin(0.5); // Center the origin
    // Use ADD blend mode for brighter glow effect
    this.glowOverlay.setBlendMode(Phaser.BlendModes.ADD);

    // Add all elements to container (glow must be last to be on top)
    this.add([this.faceDownRect, this.backText]);
    this.add([this.faceUpRect, this.frontText, this.statsText]);
    this.add(this.glowOverlay); // Glow on top

    // Initially show face down
    this.setFaceDown();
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
    this.faceDownRect.setVisible(false);
    this.backText.setVisible(false);

    this.faceUpRect.setVisible(true);
    this.frontText.setVisible(true);
    this.statsText.setVisible(true);
  }

  /**
   * Show face down side
   */
  private setFaceDown(): void {
    this.faceUpRect.setVisible(false);
    this.frontText.setVisible(false);
    this.statsText.setVisible(false);

    this.faceDownRect.setVisible(true);
    this.backText.setVisible(true);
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
    });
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
