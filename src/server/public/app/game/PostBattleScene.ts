import Phaser from "phaser";
import type { BattleWebSocket } from "./BattleWebSocket";
import { SHOW_FPS_COUNTER } from "./config";
import { FPSCounter } from "./objects/FPSCounter";

/**
 * PostBattleScene
 * Post-battle phase: show results, rewards, statistics
 */
export class PostBattleScene extends Phaser.Scene {
  private fpsCounter?: FPSCounter;
  private battleWS: BattleWebSocket | null = null;
  private result: any = null;

  constructor() {
    super({ key: "PostBattleScene" });
  }

  init(data: { battleWS: BattleWebSocket; result: any }) {
    // Receive WebSocket and battle result from InBattleScene
    this.battleWS = data.battleWS;
    this.result = data.result;
    console.log("PostBattleScene: Received BattleWebSocket and battle result");
  }

  create() {
    console.log("PostBattleScene: Showing battle results...");

    // Background
    const bg = this.add.rectangle(640, 360, 1280, 720, 0x1a1a2e);
    bg.setOrigin(0.5, 0.5);

    // Title
    const title = this.add.text(640, 100, "Battle Complete!", {
      fontSize: "48px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    title.setOrigin(0.5, 0.5);

    // Result message
    const resultText = this.add.text(
      640,
      200,
      this.result?.winner ? `Winner: ${this.result.winner}` : "Battle Ended",
      {
        fontSize: "32px",
        color: "#00ff00",
      }
    );
    resultText.setOrigin(0.5, 0.5);

    // Statistics placeholder
    const statsText = this.add.text(640, 300, "Battle Statistics", {
      fontSize: "24px",
      color: "#cccccc",
    });
    statsText.setOrigin(0.5, 0.5);

    // TODO: Display detailed statistics
    // - Cards played
    // - Damage dealt
    // - Turns taken
    // - MVP card

    // Exit button
    this.createExitButton();

    // Add FPS counter if enabled
    if (SHOW_FPS_COUNTER) {
      this.fpsCounter = new FPSCounter(this);
    }

    // Close WebSocket after showing results
    this.time.delayedCall(1000, () => {
      this.closeWebSocket();
    });
  }

  /**
   * Update loop
   */
  override update() {
    // Update FPS counter
    if (this.fpsCounter) {
      this.fpsCounter.updateFPS();
    }
  }

  createExitButton() {
    const buttonBg = this.add.rectangle(640, 550, 200, 50, 0x4444ff);
    buttonBg.setInteractive({ useHandCursor: true });
    buttonBg.setStrokeStyle(2, 0xffffff);

    const buttonText = this.add.text(640, 550, "Return to Lobby", {
      fontSize: "20px",
      color: "#ffffff",
    });
    buttonText.setOrigin(0.5, 0.5);

    buttonBg.on("pointerover", () => {
      buttonBg.setFillStyle(0x6666ff);
    });

    buttonBg.on("pointerout", () => {
      buttonBg.setFillStyle(0x4444ff);
    });

    buttonBg.on("pointerdown", () => {
      console.log("PostBattleScene: Exiting to lobby...");
      // Emit event for React to handle navigation
      this.events.emit("exitToLobby");
    });
  }

  closeWebSocket() {
    if (this.battleWS) {
      console.log("PostBattleScene: Closing WebSocket...");
      this.battleWS.disconnect();
      this.battleWS = null;
    }
  }

  shutdown() {
    // Ensure WebSocket is closed
    this.closeWebSocket();
    console.log("PostBattleScene: Shutting down...");
  }
}
