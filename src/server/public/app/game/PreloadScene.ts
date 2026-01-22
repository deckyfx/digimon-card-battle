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

    // Load fonts
    this.load.bitmapFont("audiowide", "/assets/fonts/Audiowide-Regular.ttf");
    this.load.bitmapFont("exo2", "/assets/fonts/Exo2-Light.ttf");
    this.load.bitmapFont("rajdhani", "/assets/fonts/Rajdhani-Medium.ttf");

    // Load card images (000-300 + back + placeholder)
    this.load.image("card-back", "/assets/images/cards/back.png");
    this.load.image("placeholder", "/assets/images/cards/placeholder.png");

    // Load all numbered card images
    for (let i = 0; i <= 300; i++) {
      const cardNum = String(i).padStart(3, "0");
      this.load.image(`card-${cardNum}`, `/assets/images/cards/${cardNum}.png`);
    }

    // Load icon images
    const icons = [
      "badge-a", "badge-c", "badge-r", "badge-u", "badge-rp",
      "badge-select-half", "badge-select-ok", "badge-select-quarter",
      "icon-darkness", "icon-digivolve", "icon-fire",
      "icon-ice", "icon-nature", "icon-option", "icon-rare"
    ];

    icons.forEach(icon => {
      this.load.svg(icon, `/assets/images/icons/${icon}.svg`);
    });
  }

  create() {
    console.log("PreloadScene: Assets loaded, transitioning to PreBattleScene...");

    // Transition to PreBattleScene
    this.scene.start("PreBattleScene");
  }
}
