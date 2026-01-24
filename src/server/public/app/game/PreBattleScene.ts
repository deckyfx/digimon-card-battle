import Phaser from "phaser";
import { BattleWebSocket } from "./BattleWebSocket";
import { TurnCard } from "./objects/TurnCard";
import { SHOW_FPS_COUNTER } from "./config";
import { FPSCounter } from "./objects/FPSCounter";
import { FONTS } from "./loaders/fontAssets";

/**
 * Enable/disable randomize of turn selection
 * If true, first card always 1st turn
 */
const DETERMINED_TURN_SELECTION = true;

/**
 * PreBattleScene
 * Pre-battle phase: player connections, turn order selection, deck loading
 */
export class PreBattleScene extends Phaser.Scene {
  private fpsCounter?: FPSCounter;
  private battleWS: BattleWebSocket | null = null;
  private statusIcon: Phaser.GameObjects.Text | null = null;
  private statusText: Phaser.GameObjects.Text | null = null;
  private playerId: string | null = null;
  private battleData: any = null;
  private isInitialized: boolean = false; // Guard against duplicate initialization

  // Turn selection UI
  private turnCard1: TurnCard | null = null;
  private turnCard2: TurnCard | null = null;
  private timerText: Phaser.GameObjects.Text | null = null;
  private timerEvent: Phaser.Time.TimerEvent | null = null;
  private turnSelectionContainer: Phaser.GameObjects.Container | null = null;

  // Turn order options from server (maps Option A/B to first/second)
  private turnOrderOptions: Array<{
    label: "Option A" | "Option B";
    value: "first" | "second";
  }> = [];

  // Player labels for updating turn order
  private player1Label: Phaser.GameObjects.Text | null = null;
  private player2Label: Phaser.GameObjects.Text | null = null;

  // Turn order data for VS animation
  private player1Turn: "1st" | "2nd" | null = null;
  private player2Turn: "1st" | "2nd" | null = null;

  // Battle start data to pass to InBattleScene
  private battleStartData: any = null;

  constructor() {
    super({ key: "PreBattleScene" });
  }

  create() {
    console.log("🎬 PreBattleScene.create() called");
    console.log("🎬 Scene is active:", this.scene.isActive("PreBattleScene"));
    console.log("🎬 Scene is visible:", this.scene.isVisible("PreBattleScene"));

    // Guard against duplicate initialization
    if (this.isInitialized) {
      console.warn(
        "⚠️ PreBattleScene.create() called again! Skipping duplicate initialization.",
      );
      return;
    }
    this.isInitialized = true;

    console.log("PreBattleScene: Starting pre-battle phase...");

    // Get battle data and player ID from registry
    this.battleData = this.registry.get("battleData");
    this.playerId = this.registry.get("playerId");

    console.log("PreBattleScene: Battle data:", this.battleData);
    console.log("PreBattleScene: Player ID:", this.playerId);

    // Background
    const bg = this.add.rectangle(640, 360, 1280, 720, 0x1a1a2e);
    bg.setOrigin(0.5, 0.5);

    // Load Font Awesome before creating status indicator
    document.fonts
      .load('32px "FontAwesome"')
      .then(() => {
        // Status indicator with icon
        this.createStatusIndicator();
      })
      .catch((error) => {
        console.error("Failed to load Font Awesome:", error);
        // Create status indicator anyway (fallback to text-only)
        this.createStatusIndicator();
      });

    // Render player avatars
    this.renderPlayerAvatars();

    // Connect to WebSocket (works for both normal and dev mode)
    this.connectWebSocket();
  }

  /**
   * Create status indicator with Font Awesome icon
   */
  createStatusIndicator() {
    // Icon (Font Awesome font)
    this.statusIcon = this.add.text(570, 100, "\uf110", {
      color: "#ffaa00",
      fontFamily: "FontAwesome",
      fontSize: "32px",
      fontStyle: "900", // Font weight for solid icons
    });
    this.statusIcon.setOrigin(0.5, 0.5);

    // Text
    this.statusText = this.add.text(640, 100, "CONNECTING...", {
      fontFamily: FONTS.UI,
      fontSize: "24px",
      color: "#ffaa00",
    });
    this.statusText.setOrigin(0, 0.5);
  }

  /**
   * Update status indicator
   * @param iconCode - Font Awesome unicode (e.g., "\uf110" for spinner)
   * @param text - Status text to display
   * @param color - Text color (hex string)
   */
  setStatus(iconCode: string, text: string, color: string) {
    if (this.statusIcon) {
      this.statusIcon.setText(iconCode);
      this.statusIcon.setColor(color);
    }
    if (this.statusText) {
      this.statusText.setText(text);
      this.statusText.setColor(color);
    }
  }

  /**
   * Hide status indicator
   */
  hideStatus() {
    if (this.statusIcon) {
      this.statusIcon.setVisible(false);
    }
    if (this.statusText) {
      this.statusText.setVisible(false);
    }
  }

  /**
   * Render player avatars with perspective transformation
   * Client always sees themselves at bottom right and opponent at top left
   */
  renderPlayerAvatars() {
    if (!this.battleData?.matchData) {
      console.warn("No battle data available for avatars");
      return;
    }

    // Determine which player I am by comparing playerId with matchData
    const player1Id = this.battleData.matchData.player1Id;
    const player2Id = this.battleData.matchData.player2Id;
    const player1Name = this.battleData.matchData.player1Name;
    const player2Name = this.battleData.matchData.player2Name;

    const iAmPlayer1 = this.playerId === player1Id;

    // Transform server's player1/player2 into client's me/opponent perspective
    const myName = iAmPlayer1 ? player1Name : player2Name;
    const opponentName = iAmPlayer1 ? player2Name : player1Name;

    console.log(`👤 Perspective: I am ${iAmPlayer1 ? "Player 1" : "Player 2"}`);
    console.log(`   My name: ${myName}`);
    console.log(`   Opponent: ${opponentName}`);

    // Avatar size (doubled to 300x300)
    const avatarSize = 300;

    // Helper function to get initials
    const getInitials = (name: string): string => {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    };

    // Helper function to generate color from name
    const getColorFromName = (name: string): number => {
      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
      }
      return Math.abs(hash) % 0xffffff;
    };

    // MY Avatar (Bottom Right) - always blue
    const myX = 1280 - avatarSize / 2 - 40;
    const myY = 720 - avatarSize / 2 - 40;
    const myColor = getColorFromName(myName);

    const myAvatar = this.add.rectangle(
      myX,
      myY,
      avatarSize,
      avatarSize,
      myColor,
    );
    myAvatar.setStrokeStyle(6, 0x4444ff);

    const myInitials = this.add.text(myX, myY, getInitials(myName), {
      fontFamily: FONTS.HEADING,
      fontSize: "128px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    myInitials.setOrigin(0.5, 0.5);

    // My name (left side, at bottom edge of avatar)
    this.player1Label = this.add.text(
      myX - avatarSize / 2 - 20,
      myY + avatarSize / 2,
      myName.toUpperCase(),
      {
        fontFamily: FONTS.NUMBERS,
        fontSize: "32px",
        color: "#4444ff",
        fontStyle: "bold",
      },
    );
    this.player1Label.setOrigin(1, 1);

    // OPPONENT Avatar (Top Left) - always red
    const oppX = avatarSize / 2 + 40;
    const oppY = avatarSize / 2 + 40;
    const oppColor = getColorFromName(opponentName);

    const oppAvatar = this.add.rectangle(
      oppX,
      oppY,
      avatarSize,
      avatarSize,
      oppColor,
    );
    oppAvatar.setStrokeStyle(6, 0xff4444);

    const oppInitials = this.add.text(oppX, oppY, getInitials(opponentName), {
      fontFamily: FONTS.HEADING,
      fontSize: "128px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    oppInitials.setOrigin(0.5, 0.5);

    // Opponent name (right side, at top edge of avatar)
    this.player2Label = this.add.text(
      oppX + avatarSize / 2 + 20,
      oppY - avatarSize / 2,
      opponentName.toUpperCase(),
      {
        fontFamily: FONTS.NUMBERS,
        fontSize: "32px",
        color: "#ff4444",
        fontStyle: "bold",
      },
    );
    this.player2Label.setOrigin(0, 0);

    // Add FPS counter if enabled
    if (SHOW_FPS_COUNTER) {
      this.fpsCounter = new FPSCounter(this);
    }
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

  connectWebSocket() {
    if (!this.playerId) {
      console.error("❌ No player ID available!");
      this.setStatus("\uf071", "ERROR: NO PLAYER ID", "#ff0000");
      return;
    }

    if (!this.battleData?.roomId) {
      console.error("❌ No room ID available!");
      this.setStatus("\uf071", "ERROR: NO ROOM ID", "#ff0000");
      return;
    }

    // Check if WebSocket already exists in registry (prevents duplicate connections)
    const existingWS = this.registry.get("battleWS") as BattleWebSocket | null;
    if (existingWS && existingWS.isConnectionActive()) {
      console.log("♻️ Reusing existing WebSocket connection from registry");
      this.battleWS = existingWS;

      this.setStatus("\uf00c", "CONNECTED! WAITING FOR BATTLE...", "#00ff00");
      return;
    }

    console.log("PreBattleScene: Connecting to WebSocket with EdenTreaty...");

    // Create BattleWebSocket instance with handlers
    this.battleWS = new BattleWebSocket({
      onOpen: () => {
        this.setStatus("\uf00c", "CONNECTED! JOINING BATTLE...", "#00ff00");
      },

      onConnected: (battleId, message) => {
        console.log(`✅ Connected to battle: ${battleId}`);
        this.setStatus("\uf00c", "SUCCESSFULLY JOINED BATTLE!", "#00ff00");
      },

      onPreBattleData: (data) => {
        console.log("📦 Received pre-battle data:", data);
        this.setStatus("\uf110", "LOADING BATTLE DATA...", "#ffaa00");
        // TODO: Display player info
      },

      onTurnSelectionPrompt: (data) => {
        console.log("🎲 Turn selection prompt:", data);

        // Store turn order options from server
        this.turnOrderOptions = data.options;
        console.log("   Options from server:", this.turnOrderOptions);

        this.setStatus("\uf522", "SELECT YOUR TURN ORDER!", "#ffaa00");
        // Show turn order selection UI with 8 second timer
        this.showTurnSelection();
      },

      onTurnSelectionWaiting: (message) => {
        console.log("⏳ Waiting for opponent:", message);
        this.setStatus("\uf110", message.toUpperCase(), "#ffaa00");
      },

      onTurnOrderResult: (data) => {
        // Deprecated - keeping for backwards compatibility
        console.log("⚠️ Received deprecated turn_order_result:", data);
      },

      onBattleStart: (data) => {
        console.log("🎮 Battle starting:", data);

        // Store battle start data to pass to InBattleScene
        this.battleStartData = data;

        // Disable card interactions (but keep them visible)
        this.turnCard1?.disableInteraction();
        this.turnCard2?.disableInteraction();

        // Stop timer
        if (this.timerEvent) {
          this.timerEvent.remove();
          this.timerEvent = null;
        }

        this.setStatus(
          "\uf04b",
          `STARTING BATTLE... ${data.firstPlayer.toUpperCase()} GOES FIRST!`,
          "#00ff00",
        );

        // Update player labels with turn order
        this.updatePlayerTurnLabels(data.firstPlayer);

        // Show VS animation and then transition (cards stay visible)
        this.time.delayedCall(1000, () => {
          this.showVSAnimation();
        });

        // Cards will be cleaned up in shutdown() when scene transitions
      },

      onError: (message) => {
        console.error("❌ Server error:", message);
        this.setStatus("\uf071", `ERROR: ${message.toUpperCase()}`, "#ff0000");
      },

      onConnectionError: (error) => {
        console.error("❌ Connection error:", error);
        this.setStatus("\uf071", "CONNECTION ERROR!", "#ff0000");
        this.events.emit("connectionError", error);
      },

      onClose: () => {
        console.log("🔌 Connection closed");
        this.setStatus("\uf1e6", "CONNECTION LOST!", "#ff0000");
        this.events.emit("connectionLost");
      },

      onPong: () => {
        console.log("🏓 Pong received");
      },

      onWaitingForOpponent: (message: string) => {
        console.log("⏳ Waiting for opponent:", message);
        this.setStatus("\uf110", message.toUpperCase(), "#ffaa00");
      },

      onBothReady: (roomId: string, message: string) => {
        console.log("🎮 Both players ready!", message);
        // Hide/update status text when both players ready
        this.setStatus("\uf560", "BOTH PLAYERS CONNECTED!", "#00ff00");
        // Hide it after 1 second
        this.time.delayedCall(1000, () => {
          this.hideStatus();
        });
        // Wait for turn selection prompt or battle start from server
      },
    });

    // Connect with player ID and room ID
    this.battleWS.connect(this.playerId, this.battleData.roomId);

    // Store WebSocket in registry to prevent duplicate connections
    this.registry.set("battleWS", this.battleWS);
    console.log("📝 Stored WebSocket in registry");
  }

  /**
   * Show turn selection UI with cards and timer
   */
  showTurnSelection() {
    const centerX = 640;
    const centerY = 360;

    // Create container for turn selection UI
    this.turnSelectionContainer = this.add.container(centerX, centerY);

    // Create title
    const title = this.add.text(0, -150, "PICK A CARD", {
      fontFamily: FONTS.HEADING,
      fontSize: "42px",
      color: "#ffffff",
      fontStyle: "bold",
    });
    title.setOrigin(0.5, 0.5);
    this.turnSelectionContainer.add(title);

    // Find which option is first/second from server data
    const optionA = this.turnOrderOptions.find(
      (opt) => opt.label === "Option A",
    );
    const optionB = this.turnOrderOptions.find(
      (opt) => opt.label === "Option B",
    );

    if (!optionA || !optionB) {
      console.error("❌ Turn order options not received from server!");
      return;
    }

    // Determine which option corresponds to first/second turn
    const firstTurnOption = optionA.value === "first" ? "Option A" : "Option B";
    const secondTurnOption =
      optionA.value === "second" ? "Option A" : "Option B";

    console.log(
      `🎲 Server options: Option A = ${optionA.value}, Option B = ${optionB.value}`,
    );
    console.log(
      `   First turn = ${firstTurnOption}, Second turn = ${secondTurnOption}`,
    );

    // Randomize card positions (50% chance to swap)
    const randomSwap = DETERMINED_TURN_SELECTION ? 0 : Math.random() > 0.5;
    const leftPosition = -120;
    const rightPosition = 120;

    // Create turn cards with randomized positions
    if (randomSwap) {
      // 2nd turn on left, 1st turn on right
      this.turnCard1 = new TurnCard(this, rightPosition, 0, "1st");
      this.turnCard2 = new TurnCard(this, leftPosition, 0, "2nd");
      console.log(
        "🔀 Turn cards randomized: 2nd turn (left), 1st turn (right)",
      );
    } else {
      // 1st turn on left, 2nd turn on right (default)
      this.turnCard1 = new TurnCard(this, leftPosition, 0, "1st");
      this.turnCard2 = new TurnCard(this, rightPosition, 0, "2nd");
      console.log(
        "🔀 Turn cards randomized: 1st turn (left), 2nd turn (right)",
      );
    }

    this.turnSelectionContainer.add(this.turnCard1);
    this.turnSelectionContainer.add(this.turnCard2);

    // Handle card flip
    const handleCardFlip = (turnOrder: "1st" | "2nd") => {
      console.log(`Player selected: ${turnOrder} turn`);

      // Map visual turn order to server option using server's mapping
      const selectedOption =
        turnOrder === "1st" ? firstTurnOption : secondTurnOption;
      console.log(`   Sending to server: ${selectedOption}`);

      // Disable both cards
      this.turnCard1?.disableInteraction();
      this.turnCard2?.disableInteraction();

      // Stop timer
      if (this.timerEvent) {
        this.timerEvent.remove();
        this.timerEvent = null;
      }

      // Send selection to server
      if (this.battleWS) {
        this.battleWS.selectTurnOrder(
          selectedOption as "Option A" | "Option B",
        );
      }

      // Update status
      this.setStatus(
        "\uf110",
        `YOU SELECTED ${turnOrder.toUpperCase()} TURN. WAITING FOR OPPONENT...`,
        "#00ffff",
      );
    };

    this.turnCard1.on("flipped", () => handleCardFlip("1st"));
    this.turnCard2.on("flipped", () => handleCardFlip("2nd"));

    // Create timer text
    this.timerText = this.add.text(0, 120, "8", {
      fontFamily: FONTS.NUMBERS,
      fontSize: "48px",
      color: "#ffaa00",
      fontStyle: "bold",
    });
    this.timerText.setOrigin(0.5, 0.5);
    this.turnSelectionContainer.add(this.timerText);

    // Create timer event (8 seconds client-side, server has 10 seconds)
    let timeLeft = 8;
    this.timerEvent = this.time.addEvent({
      delay: 1000,
      repeat: 7,
      callback: () => {
        timeLeft--;
        if (this.timerText) {
          this.timerText.setText(String(timeLeft));

          // Change color when time is running out
          if (timeLeft <= 10) {
            this.timerText.setColor("#ff0000");
            // Pulse effect
            this.tweens.add({
              targets: this.timerText,
              scale: 1.3,
              duration: 200,
              yoyo: true,
              ease: "Power2",
            });
          }
        }

        // Auto-select random option if timer runs out
        if (timeLeft === 0) {
          console.log("⏱️ Timer expired! Auto-selecting random option...");
          const randomChoice = Math.random() > 0.5 ? "1st" : "2nd";
          if (randomChoice === "1st") {
            this.turnCard1?.flip();
          } else {
            this.turnCard2?.flip();
          }
        }
      },
    });
  }

  /**
   * Hide turn selection UI
   */
  hideTurnSelection() {
    // Clean up timer
    if (this.timerEvent) {
      this.timerEvent.remove();
      this.timerEvent = null;
    }

    // Destroy container (destroys all children)
    if (this.turnSelectionContainer) {
      this.turnSelectionContainer.destroy();
      this.turnSelectionContainer = null;
    }

    this.turnCard1 = null;
    this.turnCard2 = null;
    this.timerText = null;
  }

  /**
   * Store turn order data (for VS animation) with perspective transformation
   * Determines which turn "I" get and which turn "opponent" gets
   */
  updatePlayerTurnLabels(firstPlayerName: string) {
    if (!this.battleData?.matchData) return;

    const player1Id = this.battleData.matchData.player1Id;
    const player2Id = this.battleData.matchData.player2Id;
    const player1Name = this.battleData.matchData.player1Name;
    const player2Name = this.battleData.matchData.player2Name;

    const iAmPlayer1 = this.playerId === player1Id;

    // Transform to perspective: determine my turn and opponent's turn
    const myName = iAmPlayer1 ? player1Name : player2Name;
    const opponentName = iAmPlayer1 ? player2Name : player1Name;

    const myTurn = firstPlayerName === myName ? "1st" : "2nd";
    const opponentTurn = firstPlayerName === opponentName ? "1st" : "2nd";

    // Store in class properties (player1Label refers to "me", player2Label refers to "opponent")
    this.player1Turn = myTurn;
    this.player2Turn = opponentTurn;

    console.log(
      `🎯 Turn order (perspective): My turn = ${myTurn}, Opponent's turn = ${opponentTurn}`,
    );
    console.log(`   I am ${myName}, opponent is ${opponentName}`);
  }

  /**
   * Show VS animation before transitioning to battle
   */
  showVSAnimation() {
    console.log("⚔️ Showing VS animation...");

    // Avatar positions (from renderPlayerAvatars)
    const avatarSize = 300;
    const player1X = 1280 - avatarSize / 2 - 40; // 1090
    const player1Y = 720 - avatarSize / 2 - 40; // 530
    const player2X = avatarSize / 2 + 40; // 190
    const player2Y = avatarSize / 2 + 40; // 190

    // Create large VS text in center
    const vsText = this.add.text(640, 360, "VS", {
      fontFamily: FONTS.HEADING,
      fontSize: "256px",
      color: "#ffff00",
      fontStyle: "bold",
      stroke: "#000000",
      strokeThickness: 12,
    });
    vsText.setOrigin(0.5, 0.5);
    vsText.setAlpha(0);

    // Create turn order text for Player 2 (upper part - below name)
    const player2TurnText = this.add.text(
      player2X + avatarSize / 2 + 20, // Right side of avatar, aligned with name
      player2Y - avatarSize / 2 + 60, // Below the name (name is at top edge, +60 to go below it)
      `${this.player2Turn?.toUpperCase()} TURN`,
      {
        fontFamily: FONTS.NUMBERS,
        fontSize: "36px",
        color: "#ff4444",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 4,
      },
    );
    player2TurnText.setOrigin(0, 0); // Same origin as player2Label
    player2TurnText.setAlpha(0);

    // Create turn order text for Player 1 (lower part - above name)
    const player1TurnText = this.add.text(
      player1X - avatarSize / 2 - 20, // Left side of avatar, aligned with name
      player1Y + avatarSize / 2 - 60, // Above the name (name is at bottom edge, -60 to go above it)
      `${this.player1Turn?.toUpperCase()} TURN`,
      {
        fontFamily: FONTS.NUMBERS,
        fontSize: "36px",
        color: "#4444ff",
        fontStyle: "bold",
        stroke: "#000000",
        strokeThickness: 4,
      },
    );
    player1TurnText.setOrigin(1, 1); // Same origin as player1Label
    player1TurnText.setAlpha(0);

    // Animate all elements: VS text scales, turn texts fade in
    this.tweens.add({
      targets: vsText,
      alpha: 1,
      scale: { from: 3, to: 1 },
      duration: 500,
      ease: "Back.easeOut",
    });

    this.tweens.add({
      targets: [player1TurnText, player2TurnText],
      alpha: 1,
      duration: 500,
      ease: "Power2",
      onComplete: () => {
        // Wait 2 seconds, then fade out and transition
        this.time.delayedCall(2000, () => {
          // Fade out all elements
          this.tweens.add({
            targets: [vsText, player1TurnText, player2TurnText],
            alpha: 0,
            duration: 300,
            onComplete: () => {
              vsText.destroy();
              player1TurnText.destroy();
              player2TurnText.destroy();
            },
          });

          // Fade out entire scene
          this.cameras.main.fadeOut(500, 0, 0, 0);

          // Transition to InBattleScene
          this.cameras.main.once("camerafadeoutcomplete", () => {
            this.transitionToInBattle();
          });
        });
      },
    });
  }

  transitionToInBattle() {
    console.log("PreBattleScene: Transitioning to InBattleScene...");

    // Clean up turn selection if still visible
    this.hideTurnSelection();

    // Transfer WebSocket and battle start data to next scene
    this.scene.start("InBattleScene", {
      battleWS: this.battleWS,
      battleStartData: this.battleStartData,
    });
  }

  shutdown() {
    // Don't close WebSocket - pass it to next scene
    console.log("PreBattleScene: Shutting down...");

    // Clean up turn selection
    this.hideTurnSelection();

    // Reset initialization flag to allow scene restart
    this.isInitialized = false;
  }
}
