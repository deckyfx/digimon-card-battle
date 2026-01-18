import Phaser from "phaser";
import { cardData } from "../loaders/cardData";
import { loadAllCardAssets } from "../loaders/cardAssets";
import { loadAllBoardAssets } from "../loaders/boardAssets";
import { loadAllFontAssets } from "../loaders/fontAssets";
import { loadAllDialogAssets } from "../loaders/dialogAssets";
import { loadAttackAssets } from "../loaders/attackAssets";
import { loadAnimationsConfig, loadAllAnimationAssets } from "../loaders/animationAssets";
import { AnimationManager } from "../managers/AnimationManager";
import { CardEventBus } from "../eventBuses/CardEventBus";

/**
 * PreloaderScene
 * Loads all game assets and card data before starting the battle
 */
export class PreloaderScene extends Phaser.Scene {
  private loadingText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private percentText!: Phaser.GameObjects.Text;
  private assetText!: Phaser.GameObjects.Text;
  private cardDataLoaded = false;
  private animationsLoaded = false;

  constructor() {
    super({ key: "PreloaderScene" });
  }

  preload() {
    this.createLoadingUI();
    this.loadCardData();
    this.loadAnimations();
    this.loadAllGameAssets();
  }

  /**
   * Create loading progress UI
   */
  private createLoadingUI() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Loading text
    this.loadingText = this.add.text(width / 2, height / 2 - 100, "Loading Digimon Battle...", {
      fontSize: "32px",
      color: "#ffffff",
      fontFamily: "Arial",
    });
    this.loadingText.setOrigin(0.5, 0.5);

    // Progress box (background)
    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x222222, 0.8);
    this.progressBox.fillRect(width / 2 - 160, height / 2 - 30, 320, 50);

    // Progress bar (foreground)
    this.progressBar = this.add.graphics();

    // Percent text
    this.percentText = this.add.text(width / 2, height / 2 - 5, "0%", {
      fontSize: "24px",
      color: "#ffffff",
      fontFamily: "Arial",
    });
    this.percentText.setOrigin(0.5, 0.5);

    // Asset loading text
    this.assetText = this.add.text(width / 2, height / 2 + 50, "", {
      fontSize: "16px",
      color: "#888888",
      fontFamily: "Arial",
    });
    this.assetText.setOrigin(0.5, 0.5);

    // Listen to Phaser loading events
    this.load.on("progress", this.updateProgressBar, this);
    this.load.on("fileprogress", this.updateAssetText, this);
    this.load.on("complete", this.onLoadComplete, this);
  }

  /**
   * Load card data from API
   */
  private async loadCardData() {
    try {
      this.assetText.setText("Loading card data from server...");

      await cardData.load();

      this.cardDataLoaded = true;
      console.log(`[PreloaderScene] Card data loaded: ${cardData.count} cards`);

      this.assetText.setText(`Loaded ${cardData.count} cards from database`);

      // Emit event to React side so debug panel can populate
      CardEventBus.emit("system:cardDataLoaded", { count: cardData.count });
    } catch (error) {
      console.error("[PreloaderScene] Failed to load card data:", error);
      this.assetText.setText("Failed to load card data!");
      this.assetText.setColor("#ff0000");
    }
  }

  /**
   * Load RMMV animations and initialize AnimationManager
   */
  private async loadAnimations() {
    try {
      this.assetText.setText("Loading animations config...");

      // Load animations.json
      const animConfigs = await loadAnimationsConfig(this);

      if (animConfigs.length === 0) {
        console.warn("[PreloaderScene] No animations loaded, skipping");
        this.animationsLoaded = true;
        return;
      }

      // Initialize AnimationManager with configs
      const animManager = AnimationManager.getInstance();
      animManager.initialize(this, animConfigs);

      // Get aggregated assets and load them
      const assets = animManager.getAssets();
      loadAllAnimationAssets(this, assets);

      this.animationsLoaded = true;
      console.log(
        `[PreloaderScene] Animation system initialized: ${animConfigs.length} animations, ${assets.spritesheets.length} sprites, ${assets.soundEffects.length} SFX`
      );

      this.assetText.setText(`Loaded ${animConfigs.length} animations`);
    } catch (error) {
      console.error("[PreloaderScene] Failed to load animations:", error);
      this.assetText.setText("Failed to load animations!");
      this.assetText.setColor("#ff0000");
      this.animationsLoaded = true; // Continue anyway
    }
  }

  /**
   * Load all game assets (fonts, images, audio, etc.)
   * This is called during the preload phase
   */
  private loadAllGameAssets() {
    console.log("[PreloaderScene] Loading game assets...");

    // ============================================================
    // CURRENT ASSET LOADING
    // ============================================================

    // Load custom fonts
    loadAllFontAssets(this);

    // Load all card assets (images, badges, icons, frames)
    loadAllCardAssets(this);

    // Load all board assets (background, UI, zones)
    loadAllBoardAssets(this);

    // Load all dialog assets (9-patch UI elements)
    loadAllDialogAssets(this);

    // Load all attack assets (circle, triangle, cross)
    loadAttackAssets(this);

    // ============================================================
    // FUTURE AUDIO ASSETS (Add when ready)
    // ============================================================

    // --- Background Music ---
    // this.load.audio('bgm_battle', '/webgl/assets/audio/music/battle.mp3');
    // this.load.audio('bgm_menu', '/webgl/assets/audio/music/menu.mp3');

    // --- Sound Effects ---
    // this.load.audio('sfx_card_draw', '/webgl/assets/audio/sfx/card_draw.wav');
    // this.load.audio('sfx_card_play', '/webgl/assets/audio/sfx/card_play.wav');
    // this.load.audio('sfx_card_flip', '/webgl/assets/audio/sfx/card_flip.wav');
    // this.load.audio('sfx_attack', '/webgl/assets/audio/sfx/attack.wav');
    // this.load.audio('sfx_damage', '/webgl/assets/audio/sfx/damage.wav');
    // this.load.audio('sfx_digivolve', '/webgl/assets/audio/sfx/digivolve.wav');
    // this.load.audio('sfx_victory', '/webgl/assets/audio/sfx/victory.wav');
    // this.load.audio('sfx_defeat', '/webgl/assets/audio/sfx/defeat.wav');

    // --- UI Sounds ---
    // this.load.audio('sfx_button_click', '/webgl/assets/audio/sfx/button_click.wav');
    // this.load.audio('sfx_button_hover', '/webgl/assets/audio/sfx/button_hover.wav');

    // ============================================================
    // FUTURE UI/EFFECTS ASSETS (Add when ready)
    // ============================================================

    // --- Additional UI Assets ---
    // this.load.image('button_normal', '/webgl/assets/ui/button_normal.png');
    // this.load.image('button_hover', '/webgl/assets/ui/button_hover.png');
    // this.load.image('button_pressed', '/webgl/assets/ui/button_pressed.png');

    // --- Particle Effects ---
    // this.load.atlas('particles', '/webgl/assets/effects/particles.png', '/webgl/assets/effects/particles.json');
    // this.load.image('particle_star', '/webgl/assets/effects/particle_star.png');
    // this.load.image('particle_glow', '/webgl/assets/effects/particle_glow.png');

    console.log("[PreloaderScene] Asset loading queued");
  }

  /**
   * Update progress bar
   */
  private updateProgressBar(value: number) {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    this.progressBar.clear();
    this.progressBar.fillStyle(0x4444ff, 1);
    this.progressBar.fillRect(width / 2 - 150, height / 2 - 20, 300 * value, 30);

    const percent = Math.round(value * 100);
    this.percentText.setText(`${percent}%`);
  }

  /**
   * Update asset loading text
   */
  private updateAssetText(file: Phaser.Loader.File) {
    this.assetText.setText(`Loading: ${file.key}`);
  }

  /**
   * Called when all Phaser assets are loaded
   */
  private onLoadComplete() {
    console.log("[PreloaderScene] Phaser assets loaded");

    // Wait for card data to finish loading
    this.waitForCardData();
  }

  /**
   * Called after preload() completes
   */
  create() {
    console.log("[PreloaderScene] Assets loaded, waiting for data...");
  }

  /**
   * Wait for card data and animations to be loaded before proceeding
   */
  private waitForCardData() {
    if (this.cardDataLoaded && this.animationsLoaded) {
      this.startBattle();
    } else {
      // Check again in 100ms
      this.time.delayedCall(100, () => this.waitForCardData());
    }
  }

  /**
   * Start the battle scene
   */
  private startBattle() {
    this.assetText.setText("Ready! Starting battle...");

    // Small delay before transition for visual feedback
    this.time.delayedCall(500, () => {
      this.scene.start("BattleBoardScene");
    });
  }

  /**
   * Clean up
   */
  destroy() {
    this.load.off("progress", this.updateProgressBar, this);
    this.load.off("fileprogress", this.updateAssetText, this);
    this.load.off("complete", this.onLoadComplete, this);
  }
}
