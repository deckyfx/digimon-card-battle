import Phaser from "phaser";

/**
 * Board state types
 */
export type BoardState = "normal" | "p1-support" | "p2-support" | "both-support";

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

  // Board state management
  private currentState: BoardState = "both-support";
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

    // TODO: Add zone definitions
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

      // Layer 1: Mask for P1 area (hidden in both-support state)
      this.layer1 = this.scene.add.image(0, 0, "board-layer-1");
      this.layer1.setOrigin(0, 0);
      this.layer1.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer1.setDepth(1);
      this.layer1.setAlpha(0); // Start hidden (both supports revealed)
      this.add(this.layer1);
      console.log("📦 [BattleBoard] Layer 1 (Mask P1) loaded");

      // Layer 2: Mask for P2 area (hidden in both-support state)
      this.layer2 = this.scene.add.image(0, 0, "board-layer-2");
      this.layer2.setOrigin(0, 0);
      this.layer2.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer2.setDepth(2);
      this.layer2.setAlpha(0); // Start hidden (both supports revealed)
      this.add(this.layer2);
      console.log("📦 [BattleBoard] Layer 2 (Mask P2) loaded");

      // Layer 3: P1 active area (slid left in both-support state)
      this.layer3 = this.scene.add.image(-this.SLIDE_DISTANCE, 0, "board-layer-3");
      this.layer3.setOrigin(0, 0);
      this.layer3.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer3.setDepth(3);
      this.add(this.layer3);
      console.log("📦 [BattleBoard] Layer 3 (P1 Active) loaded");

      // Layer 4: P2 active area (slid right in both-support state)
      this.layer4 = this.scene.add.image(this.SLIDE_DISTANCE, 0, "board-layer-4");
      this.layer4.setOrigin(0, 0);
      this.layer4.setDisplaySize(this.boardWidth, this.boardHeight);
      this.layer4.setDepth(4);
      this.add(this.layer4);
      console.log("📦 [BattleBoard] Layer 4 (P2 Active) loaded");

      console.log("✨ [BattleBoard] All 5 layers rendered in both-support state (ready for zone plotting)");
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
    super.destroy(fromScene);
  }
}
