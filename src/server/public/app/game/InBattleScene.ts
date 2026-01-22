import Phaser from "phaser";
import type { BattleWebSocket } from "./BattleWebSocket";

/**
 * InBattleScene
 * Main battle gameplay: card plays, attacks, turns
 */
export class InBattleScene extends Phaser.Scene {
  private battleWS: BattleWebSocket | null = null;

  constructor() {
    super({ key: "InBattleScene" });
  }

  init(data: { battleWS: BattleWebSocket }) {
    // Receive WebSocket from PreBattleScene
    this.battleWS = data.battleWS;
    console.log("InBattleScene: Received BattleWebSocket from PreBattleScene");
  }

  create() {
    console.log("InBattleScene: Starting main battle...");

    // Fade in from black
    this.cameras.main.fadeIn(500, 0, 0, 0);

    // Background
    const bg = this.add.rectangle(640, 360, 1280, 720, 0x0f0f1e);
    bg.setOrigin(0.5, 0.5);

    // Title
    const title = this.add.text(640, 50, "Battle Arena", {
      fontSize: "36px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    title.setOrigin(0.5, 0.5);

    // Battle field zones
    this.createBattleField();

    // TODO: Setup WebSocket message handlers for in-battle events
    // The BattleWebSocket class will need methods to update handlers dynamically
    // or we need to handle in-battle messages through the existing handlers

    // TODO: Create game UI
    // - Player hand
    // - Opponent hand (card backs)
    // - Battle field
    // - HP bars
    // - Turn indicator
  }

  createBattleField() {
    // Player area (bottom)
    const playerArea = this.add.rectangle(640, 600, 1200, 200, 0x1a1a3e, 0.5);
    playerArea.setStrokeStyle(2, 0x4444ff);

    const playerLabel = this.add.text(640, 520, "Your Field", {
      fontSize: "20px",
      color: "#4444ff",
    });
    playerLabel.setOrigin(0.5, 0.5);

    // Opponent area (top)
    const opponentArea = this.add.rectangle(640, 120, 1200, 200, 0x3e1a1a, 0.5);
    opponentArea.setStrokeStyle(2, 0xff4444);

    const opponentLabel = this.add.text(640, 200, "Opponent Field", {
      fontSize: "20px",
      color: "#ff4444",
    });
    opponentLabel.setOrigin(0.5, 0.5);

    // Center field
    const centerText = this.add.text(640, 360, "Battle in Progress", {
      fontSize: "24px",
      color: "#888888",
    });
    centerText.setOrigin(0.5, 0.5);
  }

  handleServerMessage(message: any) {
    console.log("InBattleScene received:", message);

    switch (message.type) {
      case "turn_start":
        console.log("🎮 Turn started");
        // TODO: Update UI, enable/disable actions
        break;

      case "card_played":
        console.log("🃏 Card played");
        // TODO: Animate card play
        break;

      case "attack":
        console.log("⚔️ Attack");
        // TODO: Animate attack
        break;

      case "damage":
        console.log("💥 Damage dealt");
        // TODO: Update HP, animate damage
        break;

      case "battle_end":
        console.log("🏁 Battle ended");
        // Transition to PostBattleScene
        this.time.delayedCall(2000, () => {
          this.transitionToPostBattle(message.data);
        });
        break;

      case "error":
        console.error("❌ Server error:", message.message);
        break;
    }
  }

  transitionToPostBattle(battleResult: any) {
    console.log("InBattleScene: Transitioning to PostBattleScene...");

    // Transfer WebSocket and battle result to next scene
    this.scene.start("PostBattleScene", {
      battleWS: this.battleWS,
      result: battleResult,
    });
  }

  override update() {
    // Game loop - runs every frame
    // TODO: Update animations, check input, etc.
  }

  shutdown() {
    // Don't close WebSocket - pass it to next scene
    console.log("InBattleScene: Shutting down...");
  }
}
