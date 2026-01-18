/**
 * AnimationManager - Singleton wrapper for RMMV AnimationPlayerManager
 *
 * Provides centralized animation management for the Digimon card battle game.
 * Handles loading, registration, and playback of RMMV animations.
 *
 * Usage:
 * ```typescript
 * // In PreloaderScene
 * await AnimationManager.getInstance().initialize(this);
 *
 * // In BattleBoardScene
 * await AnimationManager.getInstance().play(1, { x: 400, y: 300 });
 * ```
 */

import Phaser from "phaser";
import { AnimationPlayerManager } from "@decky.fx/rmmv-animation-player";
import type { AnimationConfig, TargetPosition, PlaybackOptions } from "@decky.fx/rmmv-animation-player";

/**
 * Animation registry entry
 */
interface AnimationEntry {
  id: number;
  name: string;
  config: AnimationConfig;
}

/**
 * AnimationManager singleton
 */
export class AnimationManager {
  private static instance: AnimationManager;

  /** AnimationPlayerManager instance */
  private manager?: AnimationPlayerManager;

  /** Scene reference */
  private scene?: Phaser.Scene;

  /** Animation registry by ID */
  private animations: Map<number, AnimationEntry> = new Map();

  /** Animation registry by name (for convenience) */
  private animationsByName: Map<string, AnimationEntry> = new Map();

  /** Whether manager is initialized */
  private initialized = false;

  /**
   * Private constructor (singleton)
   */
  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): AnimationManager {
    if (!AnimationManager.instance) {
      AnimationManager.instance = new AnimationManager();
    }
    return AnimationManager.instance;
  }

  /**
   * Initialize animation manager
   *
   * Call this in PreloaderScene after loading animations.json
   *
   * @param scene - Phaser scene instance
   * @param animationsConfig - Animations configuration from animations.json
   */
  public initialize(scene: Phaser.Scene, animationsConfig: AnimationConfig[]): void {
    if (this.initialized) {
      console.warn("[AnimationManager] Already initialized, skipping");
      return;
    }

    this.scene = scene;
    this.manager = new AnimationPlayerManager(scene);

    // Register all animations
    for (const config of animationsConfig) {
      this.registerAnimation(config);
    }

    // Register with AnimationPlayerManager
    this.manager.registerAnimations(animationsConfig);

    this.initialized = true;
  }

  /**
   * Register single animation
   */
  private registerAnimation(config: AnimationConfig): void {
    const entry: AnimationEntry = {
      id: config.animation.id,
      name: config.animation.name,
      config,
    };

    this.animations.set(entry.id, entry);
    this.animationsByName.set(entry.name.toLowerCase(), entry);
  }

  /**
   * Update scene reference after scene transition
   *
   * CRITICAL: Call this in the new scene's create() method after transitioning
   * from PreloaderScene to ensure AnimationPlayer listens to the correct scene's
   * update events.
   *
   * @param scene - New scene instance
   */
  public setScene(scene: Phaser.Scene): void {
    if (!this.manager) {
      throw new Error("[AnimationManager] Not initialized. Call initialize() first.");
    }

    this.scene = scene;
    this.manager.setScene(scene);
  }

  /**
   * Get aggregated assets for preloading
   *
   * Call this in PreloaderScene.preload() to get all assets to load
   *
   * @returns Aggregated sprite sheets and sound effects
   */
  public getAssets() {
    if (!this.manager) {
      throw new Error("[AnimationManager] Not initialized. Call initialize() first.");
    }
    return this.manager.assets();
  }

  /**
   * Play animation by ID
   *
   * @param animationId - Animation ID
   * @param position - Target position { x, y }
   * @param options - Playback options (loop, speed, callbacks)
   * @returns Promise that resolves when animation completes
   */
  public async play(
    animationId: number,
    position: TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    if (!this.manager) {
      throw new Error("[AnimationManager] Not initialized. Call initialize() first.");
    }

    const player = await this.manager.play(animationId, position, options);

    if (!player) {
      console.warn(`[AnimationManager] Animation ${animationId} not found`);
    }
  }

  /**
   * Play animation by name
   *
   * @param animationName - Animation name (case-insensitive)
   * @param position - Target position { x, y }
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playByName(
    animationName: string,
    position: TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    const entry = this.animationsByName.get(animationName.toLowerCase());
    if (!entry) {
      console.warn(`[AnimationManager] Animation "${animationName}" not found`);
      return;
    }

    await this.play(entry.id, position, options);
  }

  /**
   * Stop all active animations
   */
  public stopAll(): void {
    if (!this.manager) {
      return;
    }
    this.manager.stopAll();
  }

  /**
   * Stop specific animation
   *
   * @param animationId - Animation ID to stop
   */
  public stop(animationId: number): void {
    if (!this.manager) {
      return;
    }
    this.manager.stop(animationId);
  }

  /**
   * Check if animation is registered
   *
   * @param animationId - Animation ID
   * @returns True if registered
   */
  public isRegistered(animationId: number): boolean {
    return this.animations.has(animationId);
  }

  /**
   * Check if animation name is registered
   *
   * @param animationName - Animation name (case-insensitive)
   * @returns True if registered
   */
  public isRegisteredByName(animationName: string): boolean {
    return this.animationsByName.has(animationName.toLowerCase());
  }

  /**
   * Get animation entry by ID
   *
   * @param animationId - Animation ID
   * @returns Animation entry or undefined
   */
  public getAnimation(animationId: number): AnimationEntry | undefined {
    return this.animations.get(animationId);
  }

  /**
   * Get animation entry by name
   *
   * @param animationName - Animation name (case-insensitive)
   * @returns Animation entry or undefined
   */
  public getAnimationByName(animationName: string): AnimationEntry | undefined {
    return this.animationsByName.get(animationName.toLowerCase());
  }

  /**
   * Get all registered animation IDs
   */
  public getRegisteredIds(): number[] {
    return Array.from(this.animations.keys());
  }

  /**
   * Get all registered animation names
   */
  public getRegisteredNames(): string[] {
    return Array.from(this.animations.values()).map((entry) => entry.name);
  }

  /**
   * Get active animation count
   *
   * @param animationId - Animation ID (optional, gets total if not specified)
   * @returns Active animation count
   */
  public getActiveCount(animationId?: number): number {
    if (!this.manager) {
      return 0;
    }

    if (animationId !== undefined) {
      return this.manager.getActiveCount(animationId);
    }

    return this.manager.getTotalActiveCount();
  }

  /**
   * Destroy manager and cleanup
   *
   * Call this in scene shutdown
   */
  public destroy(): void {
    if (this.manager) {
      this.manager.destroy();
      this.manager = undefined;
    }

    this.animations.clear();
    this.animationsByName.clear();
    this.scene = undefined;
    this.initialized = false;
  }

  /**
   * Reset singleton (for testing)
   */
  public static reset(): void {
    if (AnimationManager.instance) {
      AnimationManager.instance.destroy();
      AnimationManager.instance = new AnimationManager();
    }
  }
}
