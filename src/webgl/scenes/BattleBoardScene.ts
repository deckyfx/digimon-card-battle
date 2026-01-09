import Phaser from "phaser";
import { SHOW_FPS_COUNTER } from "../config";
import { Card } from "../objects/Card";

/**
 * Battle Board Scene
 * Main game scene for card battles
 */
export class BattleBoardScene extends Phaser.Scene {
  private fpsText?: Phaser.GameObjects.Text;
  public demoCard?: Card;

  constructor() {
    super({ key: "BattleBoardScene" });
  }

  preload(): void {
    // Load assets here
  }

  create(): void {
    const { width, height } = this.cameras.main;

    // Add gradient background
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e, 1);
    graphics.fillRect(0, 0, width, height);

    // Add FPS counter if enabled
    if (SHOW_FPS_COUNTER) {
      this.fpsText = this.add.text(10, 10, "FPS: 60", {
        fontSize: "14px",
        fontFamily: "Arial",
        color: "#00ff00",
        backgroundColor: "#00000088",
        padding: { x: 10, y: 5 },
      });
    }

    // Create demo card
    this.demoCard = new Card(this, width / 2, height / 2);

    // Scene is ready for development
    console.log("Scene created:", width, "x", height);
  }

  override update(): void {
    // Update FPS counter
    if (SHOW_FPS_COUNTER && this.fpsText) {
      const fps = Math.round(this.game.loop.actualFps);
      this.fpsText.setText(`FPS: ${fps}`);
    }

    // Game loop
  }
}
