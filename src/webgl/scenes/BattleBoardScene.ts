import Phaser from "phaser";
import { SHOW_FPS_COUNTER } from "../config";
import { Card } from "../objects/Card";
import { PlayerArea } from "../objects/PlayerArea";
import { ActiveArea } from "../objects/ActiveArea";

/**
 * Battle Board Scene
 * Main game scene for card battles
 */
export class BattleBoardScene extends Phaser.Scene {
  private fpsText?: Phaser.GameObjects.Text;
  public demoCard?: Card;
  private player1Area?: PlayerArea;
  private player2Area?: PlayerArea;
  private player1ActiveArea?: ActiveArea;
  private player2ActiveArea?: ActiveArea;

  constructor() {
    super({ key: "BattleBoardScene" });
  }

  preload(): void {
    // Load player area assets
    this.load.image("player1-area-bg", "/webgl/assets/temps/p1-area.jpg");
    this.load.image("player2-area-bg", "/webgl/assets/temps/p2-area.jpg");

    // Load active area assets
    this.load.image("player1-active-bg", "/webgl/assets/temps/p1-active.jpg");
    this.load.image("player2-active-bg", "/webgl/assets/temps/p2-active.jpg");

    // Load card back
    this.load.image("assets/cards/back.png", "/webgl/assets/cards/back.png");

    // Load card faces (0-100 for now)
    for (let i = 0; i <= 100; i++) {
      const cardId = i.toString().padStart(3, "0");
      this.load.image(`assets/cards/${cardId}.png`, `/webgl/assets/cards/${cardId}.png`);
    }

    // Load type badge icons
    this.load.svg("assets/icons/badge-r.svg", "/webgl/assets/icons/badge-r.svg");
    this.load.svg("assets/icons/badge-c.svg", "/webgl/assets/icons/badge-c.svg");
    this.load.svg("assets/icons/badge-rp.svg", "/webgl/assets/icons/badge-rp.svg");
    this.load.svg("assets/icons/badge-digivolve.svg", "/webgl/assets/icons/badge-digivolve.svg");
    this.load.svg("assets/icons/badge-option.svg", "/webgl/assets/icons/badge-option.svg");

    // Load specialty icons
    this.load.svg("assets/icons/specialty-fire.svg", "/webgl/assets/icons/specialty-fire.svg");
    this.load.svg("assets/icons/specialty-ice.svg", "/webgl/assets/icons/specialty-ice.svg");
    this.load.svg("assets/icons/specialty-nature.svg", "/webgl/assets/icons/specialty-nature.svg");
    this.load.svg("assets/icons/specialty-darkness.svg", "/webgl/assets/icons/specialty-darkness.svg");
    this.load.svg("assets/icons/specialty-rare.svg", "/webgl/assets/icons/specialty-rare.svg");

    // Load badge select icons
    this.load.svg("assets/icons/badge-select-ok.svg", "/webgl/assets/icons/badge-select-ok.svg");
    this.load.svg("assets/icons/badge-select-half.svg", "/webgl/assets/icons/badge-select-half.svg");
    this.load.svg("assets/icons/badge-select-quarter.svg", "/webgl/assets/icons/badge-select-quarter.svg");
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
      this.fpsText.setDepth(9999); // Always on top
    }

    // Create Player 2 area (top - opponent)
    this.player2Area = new PlayerArea(this, 0, 0, 2, false);

    // Create Player 1 area (bottom)
    this.player1Area = new PlayerArea(this, 0, height - 260, 1, true);

    // Create Active Areas (middle - battle zones)
    // Player 1 active area on the left
    this.player1ActiveArea = new ActiveArea(this, 0, 260, 1, true);

    // Player 2 active area on the right (starts where player 1 ends)
    this.player2ActiveArea = new ActiveArea(this, 362, 260, 2, false);

    // Create demo card (moved up to not overlap player area)
    this.demoCard = new Card(this, width / 2, height / 2 - 150);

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
