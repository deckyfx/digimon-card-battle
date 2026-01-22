import Phaser from "phaser";
import { BattleWebSocket } from "./BattleWebSocket";

/**
 * PreBattleScene
 * Pre-battle phase: player connections, turn order selection, deck loading
 */
export class PreBattleScene extends Phaser.Scene {
  private battleWS: BattleWebSocket | null = null;
  private statusText: Phaser.GameObjects.Text | null = null;
  private playerId: string | null = null;
  private battleData: any = null;

  constructor() {
    super({ key: "PreBattleScene" });
  }

  create() {
    console.log("PreBattleScene: Starting pre-battle phase...");

    // Get battle data and player ID from registry
    this.battleData = this.registry.get("battleData");
    this.playerId = this.registry.get("playerId");

    console.log("PreBattleScene: Battle data:", this.battleData);
    console.log("PreBattleScene: Player ID:", this.playerId);

    // Background
    const bg = this.add.rectangle(640, 360, 1280, 720, 0x1a1a2e);
    bg.setOrigin(0.5, 0.5);

    // Title
    const title = this.add.text(640, 100, "Pre-Battle Phase", {
      fontSize: "48px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    title.setOrigin(0.5, 0.5);

    // Status message
    this.statusText = this.add.text(640, 200, "Connecting to battle server...", {
      fontSize: "24px",
      color: "#ffaa00",
    });
    this.statusText.setOrigin(0.5, 0.5);

    // Connect to WebSocket (works for both normal and dev mode)
    this.connectWebSocket();

    // TODO: Show player info, turn order selection UI
  }

  connectWebSocket() {
    if (!this.playerId) {
      console.error("❌ No player ID available!");
      if (this.statusText) {
        this.statusText.setText("Error: No player ID");
        this.statusText.setColor("#ff0000");
      }
      return;
    }

    if (!this.battleData?.roomId) {
      console.error("❌ No room ID available!");
      if (this.statusText) {
        this.statusText.setText("Error: No room ID");
        this.statusText.setColor("#ff0000");
      }
      return;
    }

    console.log("PreBattleScene: Connecting to WebSocket with EdenTreaty...");

    // Create BattleWebSocket instance with handlers
    this.battleWS = new BattleWebSocket({
      onOpen: () => {
        if (this.statusText) {
          this.statusText.setText("Connected! Joining battle...");
          this.statusText.setColor("#00ff00");
        }
      },

      onConnected: (battleId, message) => {
        console.log(`✅ Connected to battle: ${battleId}`);
        if (this.statusText) {
          this.statusText.setText("Successfully joined battle!");
          this.statusText.setColor("#00ff00");
        }
      },

      onPreBattleData: (data) => {
        console.log("📦 Received pre-battle data:", data);
        if (this.statusText) {
          this.statusText.setText("Loading battle data...");
        }
        // TODO: Display player info
      },

      onTurnSelectionPrompt: (data) => {
        console.log("🎲 Turn selection prompt:", data);
        if (this.statusText) {
          this.statusText.setText("Waiting for turn selection...");
        }
        // TODO: Show turn order selection UI
      },

      onTurnSelectionWaiting: (message) => {
        console.log("⏳ Waiting for opponent:", message);
        if (this.statusText) {
          this.statusText.setText(message);
        }
      },

      onTurnOrderResult: (data) => {
        console.log("✅ Turn order determined:", data);
        if (this.statusText) {
          this.statusText.setText(`Starting battle... ${data.firstPlayer} goes first!`);
        }
        // Transition to InBattleScene after showing result
        this.time.delayedCall(2000, () => {
          this.transitionToInBattle();
        });
      },

      onError: (message) => {
        console.error("❌ Server error:", message);
        if (this.statusText) {
          this.statusText.setText(`Error: ${message}`);
          this.statusText.setColor("#ff0000");
        }
      },

      onConnectionError: (error) => {
        console.error("❌ Connection error:", error);
        if (this.statusText) {
          this.statusText.setText("Connection error!");
          this.statusText.setColor("#ff0000");
        }
        this.events.emit("connectionError", error);
      },

      onClose: () => {
        console.log("🔌 Connection closed");
        if (this.statusText) {
          this.statusText.setText("Connection lost!");
          this.statusText.setColor("#ff0000");
        }
        this.events.emit("connectionLost");
      },

      onPong: () => {
        console.log("🏓 Pong received");
      },

      onWaitingForOpponent: (message: string) => {
        console.log("⏳ Waiting for opponent:", message);
        if (this.statusText) {
          this.statusText.setText(message);
          this.statusText.setColor("#ffaa00");
        }
      },

      onBothReady: (roomId: string, message: string) => {
        console.log("🎮 Both players ready!", message);
        if (this.statusText) {
          this.statusText.setText(message);
          this.statusText.setColor("#00ff00");
        }
        // TODO: Transition to actual battle scene
        this.transitionToInBattle();
      },
    });

    // Connect with player ID and room ID
    this.battleWS.connect(this.playerId, this.battleData.roomId);
  }

  transitionToInBattle() {
    console.log("PreBattleScene: Transitioning to InBattleScene...");

    // Transfer WebSocket to next scene
    this.scene.start("InBattleScene", { battleWS: this.battleWS });
  }

  shutdown() {
    // Don't close WebSocket - pass it to next scene
    console.log("PreBattleScene: Shutting down...");
  }
}
