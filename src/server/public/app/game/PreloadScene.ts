import Phaser from "phaser";

/**
 * PreloadScene
 * Loads all game assets before battle starts
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: "PreloadScene" });
  }

  preload() {
    console.log("PreloadScene: Loading assets...");

    // Create loading bar
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Loading text
    const loadingText = this.add.text(width / 2, height / 2 - 50, "Loading...", {
      fontSize: "32px",
      color: "#ffffff",
    });
    loadingText.setOrigin(0.5, 0.5);

    // Progress bar background
    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRect(width / 2 - 160, height / 2, 320, 50);

    // Progress bar
    this.load.on("progress", (value: number) => {
      progressBar.clear();
      progressBar.fillStyle(0xffffff, 1);
      progressBar.fillRect(width / 2 - 150, height / 2 + 10, 300 * value, 30);
    });

    // TODO: Load assets
    // this.load.image('card-back', '/assets/images/cards/card-back.png');
    // this.load.image('background', '/assets/images/backgrounds/battle-bg.png');
    // this.load.spritesheet('cards', '/assets/images/cards/spritesheet.png', { frameWidth: 100, frameHeight: 140 });

    // Simulate loading time for now
    this.load.image("placeholder", "/assets/images/placeholder.png");
  }

  create() {
    console.log("PreloadScene: Assets loaded, transitioning to PreBattleScene...");

    // Transition to PreBattleScene
    this.scene.start("PreBattleScene");
  }
}
