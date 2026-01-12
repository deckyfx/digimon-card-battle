import Phaser from "phaser";
import { SHOW_FPS_COUNTER, DEBUG_CARD_OBJECT, DEBUG_BATTLEBOARD_OBJECT } from "../config";
import { Card } from "../objects/Card";
import { BattleBoard } from "../objects/BattleBoard";

/**
 * Battle Board Scene
 * Main game scene for card battles
 */
export class BattleBoardScene extends Phaser.Scene {
  private fpsText?: Phaser.GameObjects.Text;
  public battleBoard?: BattleBoard; // Public for external access
  public demoCard?: Card;

  // Zone plotting helpers
  private zoneGraphics?: Phaser.GameObjects.Graphics;
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private isDragging: boolean = false;

  constructor() {
    super({ key: "BattleBoardScene" });
  }

  // Note: All assets are now loaded in PreloaderScene
  // No preload() needed here - assets are already available

  create(): void {
    const { width, height } = this.cameras.main;

    // Conditional rendering based on debug mode
    if (DEBUG_BATTLEBOARD_OBJECT) {
      // Create battle board for battle board debugging
      this.battleBoard = new BattleBoard(this, 0, 0);
    }

    if (DEBUG_CARD_OBJECT) {
      // Create demo card for card debugging at deck position
      this.demoCard = new Card(this, 200, 500, {
        displayState: "pilled", // Start in pilled state (deck)
        faceUp: false, // Start face down (deck)
        listenToEventBus: true, // Enable event bus for debug mode
      });
    }

    // Create graphics for zone plotting rectangle
    this.zoneGraphics = this.add.graphics();
    this.zoneGraphics.setDepth(10000); // Above everything for visibility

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

    // Scene is ready for development
    console.log("Scene created:", width, "x", height);

    // Setup input handlers
    this.setupInputHandlers();
  }

  /**
   * Setup mouse/touch input handlers
   */
  private setupInputHandlers(): void {
    // Mouse event handlers for zone coordinate plotting
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      console.log(`🖱️ [Click] x: ${pointer.x}, y: ${pointer.y}`);

      // Start drag tracking
      this.isDragging = true;
      this.dragStartX = pointer.x;
      this.dragStartY = pointer.y;
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (this.isDragging && this.zoneGraphics) {
        // Clear previous rectangle
        this.zoneGraphics.clear();

        // Draw rectangle from drag start to current position
        const x = Math.min(this.dragStartX, pointer.x);
        const y = Math.min(this.dragStartY, pointer.y);
        const width = Math.abs(pointer.x - this.dragStartX);
        const height = Math.abs(pointer.y - this.dragStartY);

        this.zoneGraphics.lineStyle(2, 0x00ff00, 1);
        this.zoneGraphics.strokeRect(x, y, width, height);
        this.zoneGraphics.fillStyle(0x00ff00, 0.2);
        this.zoneGraphics.fillRect(x, y, width, height);
      }
    });

    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (this.isDragging) {
        const x = Math.min(this.dragStartX, pointer.x);
        const y = Math.min(this.dragStartY, pointer.y);
        const width = Math.abs(pointer.x - this.dragStartX);
        const height = Math.abs(pointer.y - this.dragStartY);

        // Log drag completion for zone plotting
        console.log(`🎯 [Drag Complete] x: ${Math.round(x)}, y: ${Math.round(y)}, width: ${Math.round(width)}, height: ${Math.round(height)}`);

        this.isDragging = false;

        // Clear the rectangle after a short delay
        setTimeout(() => {
          if (this.zoneGraphics) {
            this.zoneGraphics.clear();
          }
        }, 1000);
      }
    });

    console.log("🎮 [Scene] Mouse event logging enabled for zone coordinate plotting");
  }

  override update(): void {
    // Update FPS counter
    if (SHOW_FPS_COUNTER && this.fpsText) {
      const fps = Math.round(this.game.loop.actualFps);
      this.fpsText.setText(`FPS: ${fps}`);
    }

    // Update battle board
    if (this.battleBoard) {
      this.battleBoard.updateBoard();
    }

    // Game loop
  }
}
