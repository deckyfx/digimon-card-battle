import Phaser from "phaser";
import {
  SHOW_FPS_COUNTER,
  DEBUG_CARD_OBJECT,
  DEBUG_BATTLEBOARD_OBJECT,
  DEBUG_DIALOG_OBJECT,
} from "../config";
import { Card } from "../objects/Card";
import { BattleBoard } from "../objects/BattleBoard";
import { ChainedDialog } from "../objects/Dialog9Patch";
import { FONTS } from "../loaders/fontAssets";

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

    if (DEBUG_DIALOG_OBJECT) {
      // Helper function to generate random position within bounds
      const randomPos = () => ({
        x: 200 + Math.random() * (width - 400), // Keep 200px margin from edges
        y: 150 + Math.random() * (height - 300), // Keep 150px margin from edges
      });

      // Demo ChainedDialog: Clean sequential dialog flow with Singleton Factory pattern
      ChainedDialog.show(this, [
        // Dialog 1: Welcome message with auto-dismiss (2 seconds)
        async (_prevResult) => {
          const pos = randomPos();
          return {
            x: pos.x,
            y: pos.y,
            textLines: [
              "Welcome to Digimon Battle!",
              "This demonstrates the ChainedDialog system.",
              "Auto-dismisses in 2 seconds...",
            ],
            textConfig: {
              fontSize: "24px",
              fontFamily: FONTS.HEADING,
              color: "#ffffff",
              lineSpacing: 15,
            },
            dismissOnClick: true,
            autoDismiss: 2000, // Auto-dismiss after 2 seconds
          };
        },

        // Dialog 2: Choice prompt
        async (_prevResult) => {
          const pos = randomPos();
          return {
            x: pos.x,
            y: pos.y,
            textLines: ["Choose your starting partner:"],
            options: [
              {
                text: "🔥 Agumon",
                callback: () => console.log("Selected: Agumon"),
              },
              {
                text: "❄️ Gabumon",
                callback: () => console.log("Selected: Gabumon"),
              },
              {
                text: "✨ Patamon",
                callback: () => console.log("Selected: Patamon"),
              },
            ],
            textConfig: {
              fontSize: "20px",
              fontFamily: FONTS.UI,
              color: "#ffffff",
            },
          };
        },

        // Dialog 3: Confirmation based on previous choice (click disabled, auto-dismiss only)
        async (prevResult) => {
          const pos = randomPos();
          const partnerNames = ["Agumon", "Gabumon", "Patamon"];
          const selectedPartner =
            prevResult !== null ? partnerNames[prevResult] : "Unknown";

          return {
            x: pos.x,
            y: pos.y,
            textLines: [
              `You selected: ${selectedPartner}!`,
              "Good luck in battle!",
              "(Cannot click, auto-dismisses in 2.5s)",
            ],
            textConfig: {
              fontSize: "22px",
              fontFamily: FONTS.HEADING,
              color: "#ffff00",
              lineSpacing: 12,
            },
            dismissOnClick: false, // Cannot click to dismiss
            autoDismiss: 2500, // Must wait for auto-dismiss (2.5 seconds)
          };
        },

        // Dialog 4: Final message (no auto-dismiss, click only)
        async (_prevResult) => {
          const pos = randomPos();
          return {
            x: pos.x,
            y: pos.y,
            textLines: [
              "ChainedDialog Demo Complete! 🎉",
              "Features demonstrated:",
              "✓ Singleton Factory pattern",
              "✓ Random positioning",
              "✓ dismissOnClick: true/false",
              "✓ autoDismiss: custom/disabled",
              "Click to finish",
            ],
            textConfig: {
              fontSize: "20px",
              fontFamily: FONTS.UI,
              color: "#00ff00",
              lineSpacing: 10,
            },
            dismissOnClick: true,
            autoDismiss: 0, // Disabled - must click to dismiss
          };
        },
      ]).then((finalResult) => {
        console.log("✅ ChainedDialog sequence completed!");
        console.log("📊 Final result:", finalResult);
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
        console.log(
          `🎯 [Drag Complete] x: ${Math.round(x)}, y: ${Math.round(
            y
          )}, width: ${Math.round(width)}, height: ${Math.round(height)}`
        );

        this.isDragging = false;

        // Clear the rectangle after a short delay
        setTimeout(() => {
          if (this.zoneGraphics) {
            this.zoneGraphics.clear();
          }
        }, 1000);
      }
    });

    console.log(
      "🎮 [Scene] Mouse event logging enabled for zone coordinate plotting"
    );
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
