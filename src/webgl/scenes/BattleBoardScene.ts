import Phaser from "phaser";
import {
  SHOW_FPS_COUNTER,
  DEBUG_CARD_OBJECT,
  DEBUG_BATTLEBOARD_OBJECT,
  DEBUG_DIALOG_OBJECT,
  DEBUG_CARDINFO_OBJECT,
  DEBUG_SELECT_ATTACK,
  DEBUG_ATTACK_OBJECT,
} from "../config";
import { Card } from "../objects/Card";
import { BattleBoard } from "../objects/BattleBoard";
import { ChainedDialog } from "../objects/Dialog9Patch";
import { CardInfo } from "../objects/CardInfo";
import { SelectAttack } from "../objects/SelectAttack";
import { Attack } from "../objects/Attack";
import { FONTS } from "../loaders/fontAssets";
import { BattleAnimations } from "../helpers/BattleAnimations";
import { AnimationManager } from "../managers/AnimationManager";

/**
 * Battle Board Scene
 * Main game scene for card battles
 */
export class BattleBoardScene extends Phaser.Scene {
  private fpsText?: Phaser.GameObjects.Text;
  public battleBoard?: BattleBoard; // Public for external access
  public demoCard?: Card;
  public cardInfo?: CardInfo; // Public for external access
  public selectAttackOpponent?: SelectAttack; // Public for external access
  public selectAttackPlayer?: SelectAttack; // Public for external access
  public attackPlayer?: Attack; // Public for external access
  public attackOpponent?: Attack; // Public for external access

  constructor() {
    super({ key: "BattleBoardScene" });
  }

  // Note: All assets are now loaded in PreloaderScene
  // No preload() needed here - assets are already available

  create(): void {
    const { width, height } = this.cameras.main;

    // CRITICAL: Update AnimationManager scene reference after transition from PreloaderScene
    // This ensures AnimationPlayer listens to BattleBoardScene's update events
    const animManager = AnimationManager.getInstance();
    animManager.setScene(this);

    // Conditional rendering based on debug mode
    if (DEBUG_BATTLEBOARD_OBJECT) {
      // Create CardInfo for BattleBoard card highlighting
      this.cardInfo = new CardInfo(this, CardInfo.TOP_POSITION.x, CardInfo.TOP_POSITION.y);

      // Create battle board for battle board debugging
      this.battleBoard = new BattleBoard(this, 0, 0);

      // Connect CardInfo to BattleBoard for card highlighting
      this.battleBoard.setCardInfo(this.cardInfo);
    } else if (DEBUG_CARDINFO_OBJECT) {
      // Create standalone CardInfo for CardInfo debugging only
      this.cardInfo = new CardInfo(this, CardInfo.TOP_POSITION.x, CardInfo.TOP_POSITION.y);
    } else if (DEBUG_SELECT_ATTACK) {
      // Create two SelectAttack panels for debugging - one for opponent, one for player
      this.selectAttackOpponent = new SelectAttack(this, SelectAttack.TOP_POSITION.x, SelectAttack.TOP_POSITION.y, "opponent");
      this.selectAttackOpponent.setDisplayMode("top"); // Start with opponent panel visible at top

      this.selectAttackPlayer = new SelectAttack(this, SelectAttack.BOTTOM_POSITION.x, SelectAttack.BOTTOM_POSITION.y, "player");
      this.selectAttackPlayer.setDisplayMode("bottom"); // Start with player panel visible at bottom
    } else if (DEBUG_ATTACK_OBJECT) {
      // Create two Attack objects for debugging - one for player, one for opponent
      this.attackPlayer = new Attack(this, Attack.PLAYER_POSITION.x, Attack.PLAYER_POSITION.y, "player");
      this.attackOpponent = new Attack(this, Attack.OPPONENT_POSITION.x, Attack.OPPONENT_POSITION.y, "opponent");

      // Listen for debug panel events
      this.setupAttackDebugListeners();
    }

    if (DEBUG_CARD_OBJECT) {
      // Create demo card for card debugging at deck position
      this.demoCard = new Card(this, 200, 500, {
        displayState: "pilled", // Start in pilled state (deck)
        faceUp: false, // Start face down (deck)
        listenToEventBus: true, // Enable event bus for debug mode
      });

      // Setup animation listener for card
      this.setupCardAnimationListener();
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

  /**
   * Setup event listeners for Attack debug panel
   */
  private setupAttackDebugListeners(): void {
    // Player attack events
    window.addEventListener("attack:player", ((event: CustomEvent) => {
      const { attackType } = event.detail;
      if (this.attackPlayer) {
        this.attackPlayer.animateAttack(attackType);
      }
    }) as EventListener);

    window.addEventListener("attack:player:reset", () => {
      if (this.attackPlayer) {
        this.attackPlayer.reset();
      }
    });

    // Opponent attack events
    window.addEventListener("attack:opponent", ((event: CustomEvent) => {
      const { attackType } = event.detail;
      if (this.attackOpponent) {
        this.attackOpponent.animateAttack(attackType);
      }
    }) as EventListener);

    window.addEventListener("attack:opponent:reset", () => {
      if (this.attackOpponent) {
        this.attackOpponent.reset();
      }
    });

    console.log("✅ [BattleBoardScene] Attack debug listeners set up");
  }

  /**
   * Setup event listener for card animation from debug panel
   */
  private setupCardAnimationListener(): void {
    window.addEventListener("card:play-animation", ((event: CustomEvent) => {
      const { animationId } = event.detail;
      if (this.demoCard) {
        console.log(`🎬 [BattleBoardScene] Playing animation ID ${animationId} on card`);

        const battleAnims = new BattleAnimations(this);
        // Use card object directly as target (has x, y properties and setTint method)
        battleAnims.playAnimationById(animationId, this.demoCard)
          .then(() => {
            console.log(`✅ [BattleBoardScene] Card animation complete: ID ${animationId}`);
          })
          .catch((error) => {
            console.error(`❌ [BattleBoardScene] Card animation failed:`, error);
          });
      }
    }) as EventListener);

    console.log("✅ [BattleBoardScene] Card animation listener set up");
  }
}
