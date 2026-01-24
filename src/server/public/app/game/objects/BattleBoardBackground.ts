import Phaser from "phaser";
import { SLIDE_DISTANCE, BOARD_WIDTH, BOARD_HEIGHT } from "./BattleBoardConfig";

/**
 * BattleBoardBackground
 * Manages the 5-layer background system with support visibility animations
 *
 * Layer structure:
 * - Layer 0: Base background (always visible)
 * - Layer 1: Mask for P1 area (hidden when player support visible)
 * - Layer 2: Mask for P2 area (hidden when opponent support visible)
 * - Layer 3: P1 active area (slides left when player support visible)
 * - Layer 4: P2 active area (slides right when opponent support visible)
 *
 * Fallback: Gradient background if layers not available
 */
export class BattleBoardBackground {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;

  // Background layers
  private layer0?: Phaser.GameObjects.Image; // Base background
  private layer1?: Phaser.GameObjects.Image; // Mask for P1 area
  private layer2?: Phaser.GameObjects.Image; // Mask for P2 area
  private layer3?: Phaser.GameObjects.Image; // P1 active area
  private layer4?: Phaser.GameObjects.Image; // P2 active area
  private boardGraphics?: Phaser.GameObjects.Graphics; // Fallback gradient

  /**
   * Create background layer system
   * @param scene - Phaser scene
   * @param container - Container to add layers to
   */
  constructor(
    scene: Phaser.Scene,
    container: Phaser.GameObjects.Container,
  ) {
    this.scene = scene;
    this.container = container;

    this.initializeLayers();
  }

  /**
   * Initialize all background layers
   * Checks if layer textures exist, otherwise uses gradient fallback
   */
  private initializeLayers(): void {
    const layersExist = [
      "board-layer-0",
      "board-layer-1",
      "board-layer-2",
      "board-layer-3",
      "board-layer-4",
    ].every((key) => this.scene.textures.exists(key));

    if (layersExist) {
      this.createImageLayers();
    } else {
      this.createGradientFallback();
    }
  }

  /**
   * Create all 5 image layers
   */
  private createImageLayers(): void {
    // Layer 0: Base background (always visible)
    this.layer0 = this.scene.add.image(0, 0, "board-layer-0");
    this.layer0.setOrigin(0, 0);
    this.layer0.setDisplaySize(BOARD_WIDTH, BOARD_HEIGHT);
    this.layer0.setDepth(0);
    this.container.add(this.layer0);
    console.log("📦 [BattleBoardBackground] Layer 0 (Base) loaded");

    // Layer 1: Mask for P1 area (visible in normal state)
    this.layer1 = this.scene.add.image(0, 0, "board-layer-1");
    this.layer1.setOrigin(0, 0);
    this.layer1.setDisplaySize(BOARD_WIDTH, BOARD_HEIGHT);
    this.layer1.setDepth(1);
    this.layer1.setAlpha(1); // Start visible (supports collapsed)
    this.container.add(this.layer1);
    console.log("📦 [BattleBoardBackground] Layer 1 (Mask P1) loaded");

    // Layer 2: Mask for P2 area (visible in normal state)
    this.layer2 = this.scene.add.image(0, 0, "board-layer-2");
    this.layer2.setOrigin(0, 0);
    this.layer2.setDisplaySize(BOARD_WIDTH, BOARD_HEIGHT);
    this.layer2.setDepth(2);
    this.layer2.setAlpha(1); // Start visible (supports collapsed)
    this.container.add(this.layer2);
    console.log("📦 [BattleBoardBackground] Layer 2 (Mask P2) loaded");

    // Layer 3: P1 active area (centered in normal state)
    this.layer3 = this.scene.add.image(0, 0, "board-layer-3");
    this.layer3.setOrigin(0, 0);
    this.layer3.setDisplaySize(BOARD_WIDTH, BOARD_HEIGHT);
    this.layer3.setDepth(3);
    this.container.add(this.layer3);
    console.log("📦 [BattleBoardBackground] Layer 3 (P1 Active) loaded");

    // Layer 4: P2 active area (centered in normal state)
    this.layer4 = this.scene.add.image(0, 0, "board-layer-4");
    this.layer4.setOrigin(0, 0);
    this.layer4.setDisplaySize(BOARD_WIDTH, BOARD_HEIGHT);
    this.layer4.setDepth(4);
    this.container.add(this.layer4);
    console.log("📦 [BattleBoardBackground] Layer 4 (P2 Active) loaded");

    console.log(
      "✨ [BattleBoardBackground] All 5 layers rendered in normal state (supports collapsed)",
    );
  }

  /**
   * Create gradient fallback when layer textures not available
   */
  private createGradientFallback(): void {
    this.boardGraphics = this.scene.add.graphics();
    this.boardGraphics.fillGradientStyle(
      0x1a1a2e,
      0x1a1a2e,
      0x16213e,
      0x16213e,
      1,
    );
    this.boardGraphics.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    this.container.add(this.boardGraphics);
    console.log(
      "⚠️ [BattleBoardBackground] Board layers not found, using gradient fallback",
    );
  }

  /**
   * Update support visibility with animation for a specific owner
   * Controls mask layer and active area slide
   * Player: Layer 1 (mask) and Layer 3 (active area slide left)
   * Opponent: Layer 2 (mask) and Layer 4 (active area slide right)
   * @param owner - "player" or "opponent"
   * @param visible - Whether support should be visible
   * @param duration - Animation duration in ms (default: 400)
   */
  public setSupportVisible(
    owner: "player" | "opponent",
    visible: boolean,
    duration: number = 400,
  ): void {
    const isPlayer = owner === "player";
    const maskLayer = isPlayer ? this.layer1 : this.layer2;
    const activeLayer = isPlayer ? this.layer3 : this.layer4;
    const slideDistance = isPlayer ? -SLIDE_DISTANCE : SLIDE_DISTANCE;

    // Update mask layer - hide when support visible
    if (maskLayer) {
      this.scene.tweens.add({
        targets: maskLayer,
        alpha: visible ? 0 : 1, // Hide mask when support visible
        duration: duration,
        ease: "Power2",
      });
    }

    // Update active area layer - slide when support visible
    if (activeLayer) {
      this.scene.tweens.add({
        targets: activeLayer,
        x: visible ? slideDistance : 0,
        duration: duration,
        ease: "Power2",
      });
    }
  }

  /**
   * @deprecated Use setSupportVisible("player", visible, duration) instead
   */
  public setPlayerSupportVisible(
    visible: boolean,
    duration: number = 400,
  ): void {
    this.setSupportVisible("player", visible, duration);
  }

  /**
   * @deprecated Use setSupportVisible("opponent", visible, duration) instead
   */
  public setOpponentSupportVisible(
    visible: boolean,
    duration: number = 400,
  ): void {
    this.setSupportVisible("opponent", visible, duration);
  }

  /**
   * Destroy all layers and graphics
   */
  public destroy(): void {
    if (this.layer0) this.layer0.destroy();
    if (this.layer1) this.layer1.destroy();
    if (this.layer2) this.layer2.destroy();
    if (this.layer3) this.layer3.destroy();
    if (this.layer4) this.layer4.destroy();
    if (this.boardGraphics) this.boardGraphics.destroy();
  }
}
