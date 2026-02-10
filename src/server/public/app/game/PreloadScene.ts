import Phaser from "phaser";
import { loadAllCardAssets } from "./loaders/cardAssets";
import { loadAllBoardAssets } from "./loaders/boardAssets";
import { loadAllFontAssets, waitForFonts } from "./loaders/fontAssets";
import { loadAllDialogAssets } from "./loaders/dialogAssets";
import { loadAttackAssets } from "./loaders/attackAssets";
import {
  loadAnimationsConfig,
  loadAllAnimationAssets,
} from "./loaders/animationAssets";
import { AnimationManager } from "./managers/AnimationManager";
import { SHOW_FPS_COUNTER } from "./config";
import { FPSCounter } from "./objects/FPSCounter";
import { cardData } from "./loaders/cardDataLoader";
import { Eden } from "@react-app/lib/api";
import { tryEdenApi } from "@utils/tryEdenApi";
import type { apiBattleSchemas } from "@api/apiBattle";
import type { Static } from "elysia";

// Infer the game data type from the API schema
type GameDataResponse = Static<
  typeof apiBattleSchemas.getGameData.response["200"]
>;
type GameData = GameDataResponse["data"];

/**
 * PreloadScene
 * Loads all game assets before battle starts
 * Uses centralized loader functions for organized asset management
 */
export class PreloadScene extends Phaser.Scene {
  private fpsCounter?: FPSCounter;
  private loadingText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private percentText!: Phaser.GameObjects.Text;
  private assetText!: Phaser.GameObjects.Text;
  private animationsLoaded = false;
  private cardDataLoaded = false;
  private gameDataLoaded = false;
  private fontsLoaded = false;

  // Game data (shared between scenes via registry)
  private gameData: GameData | null = null;

  constructor() {
    super({ key: "PreloadScene" });
  }

  preload() {
    this.createLoadingUI();
    this.loadGameData();
    this.loadCardData();
    this.loadAnimations();
    this.loadAllGameAssets();
    this.loadFonts();
  }

  /**
   * Create loading progress UI
   */
  private createLoadingUI() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Loading text
    this.loadingText = this.add.text(
      width / 2,
      height / 2 - 100,
      "Loading Battle Assets...",
      {
        fontSize: "32px",
        color: "#ffffff",
        fontFamily: "Arial",
      },
    );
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
   * Load game data from API (battle room info, players, decks, partners)
   */
  private async loadGameData() {
    try {
      this.assetText.setText("Loading game data...");

      // Get roomId from URL query parameters
      const urlParams = new URLSearchParams(window.location.search);
      const roomId = urlParams.get("roomId");

      if (!roomId) {
        console.warn(
          "[PreloadScene] No roomId in URL, skipping game data load",
        );
        this.gameDataLoaded = true;
        return;
      }

      // Fetch game data from server using tryEdenApi wrapper
      const [data, error] = await tryEdenApi(() =>
        Eden.api.battle["game-data"]({ roomId }).get(),
      );

      if (error) {
        throw new Error(`Failed to load game data: ${error.message}`);
      }

      this.gameData = data.data;

      // Store in registry for other scenes to access
      this.registry.set("gameData", this.gameData);

      this.gameDataLoaded = true;

      this.assetText.setText(`Game data loaded`);
    } catch (error) {
      console.error("[PreloadScene] Failed to load game data:", error);
      this.assetText.setText("Failed to load game data!");
      this.assetText.setColor("#ff0000");
      this.gameDataLoaded = true; // Continue anyway
    }
  }

  /**
   * Load card data from API
   */
  private async loadCardData() {
    try {
      this.assetText.setText("Loading card data...");

      await cardData.load();

      // Verify cards were actually loaded
      if (cardData.count === 0) {
        throw new Error("No cards loaded from API (received empty array)");
      }

      this.cardDataLoaded = true;

      this.assetText.setText(`Loaded ${cardData.count} cards`);
    } catch (error) {
      console.error(
        "[PreloadScene] CRITICAL: Failed to load card data:",
        error,
      );
      this.assetText.setText("CRITICAL ERROR: Failed to load card data!");
      this.assetText.setColor("#ff0000");

      // Show error message and stop
      this.showCriticalError(
        "Failed to load card data. Please refresh the page.",
      );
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
        console.warn(
          "[PreloadScene] No animations loaded, skipping animation system",
        );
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

      this.assetText.setText(`Loaded ${animConfigs.length} animations`);
    } catch (error) {
      console.error("[PreloadScene] Failed to load animations:", error);
      this.assetText.setText("Failed to load animations!");
      this.assetText.setColor("#ff0000");
      this.animationsLoaded = true; // Continue anyway
    }
  }

  /**
   * Load custom fonts and wait for them to be ready
   */
  private async loadFonts() {
    try {
      this.assetText.setText("Loading custom fonts...");

      // Load custom fonts (creates @font-face rules)
      loadAllFontAssets(this);

      // Wait for fonts to be ready before proceeding
      await waitForFonts();

      this.fontsLoaded = true;

      this.assetText.setText("Fonts loaded");
    } catch (error) {
      console.error("[PreloadScene] Failed to load fonts:", error);
      this.assetText.setText("Failed to load fonts!");
      this.assetText.setColor("#ff0000");
      this.fontsLoaded = true; // Continue anyway (will use fallback fonts)
    }
  }

  /**
   * Load all game assets using centralized loader functions
   */
  private loadAllGameAssets() {
    // Load all card assets (images, badges, icons, frames)
    loadAllCardAssets(this);

    // Load all board assets (layers, backgrounds, UI)
    loadAllBoardAssets(this);

    // Load all dialog assets (9-patch UI elements)
    loadAllDialogAssets(this);

    // Load all attack assets (circle, triangle, cross indicators)
    loadAttackAssets(this);
  }

  /**
   * Update progress bar
   */
  private updateProgressBar(value: number) {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    this.progressBar.clear();
    this.progressBar.fillStyle(0x4444ff, 1);
    this.progressBar.fillRect(
      width / 2 - 150,
      height / 2 - 20,
      300 * value,
      30,
    );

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
    // Wait for animations to finish loading
    this.waitForAnimations();
  }

  /**
   * Called after preload() completes
   */
  create() {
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

  /**
   * Wait for all async loading to complete before proceeding
   */
  private waitForAnimations() {
    if (
      this.animationsLoaded &&
      this.cardDataLoaded &&
      this.gameDataLoaded &&
      this.fontsLoaded
    ) {
      this.startPreBattle();
    } else {
      // Check again in 100ms
      this.time.delayedCall(100, () => this.waitForAnimations());
    }
  }

  /**
   * Start the pre-battle scene
   */
  private startPreBattle() {
    this.assetText.setText("Ready! Starting battle...");

    // Small delay before transition for visual feedback
    this.time.delayedCall(500, () => {
      this.scene.start("PreBattleScene");
    });
  }

  /**
   * Show critical error that prevents battle from starting
   */
  private showCriticalError(message: string) {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Clear existing UI
    this.progressBar.clear();
    this.progressBox.clear();
    this.percentText.destroy();

    // Show error message
    this.loadingText.setText("CRITICAL ERROR");
    this.loadingText.setColor("#ff0000");

    const errorMsg = this.add.text(width / 2, height / 2 + 50, message, {
      fontSize: "20px",
      color: "#ffffff",
      fontFamily: "Arial",
      align: "center",
      wordWrap: { width: 600 },
    });
    errorMsg.setOrigin(0.5, 0.5);

    // Add instruction to check console
    const consoleMsg = this.add.text(
      width / 2,
      height / 2 + 120,
      "Check browser console (F12) for details",
      {
        fontSize: "16px",
        color: "#888888",
        fontFamily: "Arial",
      },
    );
    consoleMsg.setOrigin(0.5, 0.5);

    // Prevent scene from proceeding
    this.cardDataLoaded = false;
    this.gameDataLoaded = false;
    this.animationsLoaded = false;
  }

  /**
   * Clean up event listeners
   */
  shutdown() {
    this.load.off("progress", this.updateProgressBar, this);
    this.load.off("fileprogress", this.updateAssetText, this);
    this.load.off("complete", this.onLoadComplete, this);
  }
}
