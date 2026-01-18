/**
 * Animation Assets Loader
 *
 * Loads all RMMV animation-related assets:
 * - animations.json config file
 * - Sprite sheets (192x192 cells)
 * - Sound effects
 *
 * Usage:
 * ```typescript
 * // In PreloaderScene.preload()
 * await loadAllAnimationAssets(this);
 * ```
 */

import Phaser from "phaser";
import type { AnimationConfig } from "@decky.fx/rmmv-animation-player";
import type { AggregatedAssets } from "@decky.fx/rmmv-animation-player";

/**
 * Base path for animation assets
 *
 * Note: Using /webgl/assets path which maps to src/webgl/assets in the project
 */
export const ANIMATION_ASSETS_BASE = "/webgl/assets";

/**
 * Animation asset paths
 */
export const ANIMATION_PATHS = {
  CONFIG: `${ANIMATION_ASSETS_BASE}/animations/animations.json`,
  SPRITES: `${ANIMATION_ASSETS_BASE}/animation-sprites`,
  SOUND_EFFECTS: `${ANIMATION_ASSETS_BASE}/se`,
} as const;

/**
 * Load animations.json configuration file
 *
 * @param scene - Phaser scene instance
 * @returns Promise that resolves with animation configs array
 */
export async function loadAnimationsConfig(scene: Phaser.Scene): Promise<AnimationConfig[]> {
  try {
    const response = await fetch(ANIMATION_PATHS.CONFIG);

    if (!response.ok) {
      console.warn(`[AnimationAssets] animations.json not found at ${ANIMATION_PATHS.CONFIG}`);
      return [];
    }

    const data = await response.json();

    // Handle both array and object formats
    let configs: AnimationConfig[];
    if (Array.isArray(data)) {
      configs = data;
    } else if (data.animations && Array.isArray(data.animations)) {
      configs = data.animations;
    } else {
      console.warn("[AnimationAssets] Invalid animations.json format");
      return [];
    }

    return configs;
  } catch (error) {
    console.error("[AnimationAssets] Failed to load animations.json:", error);
    return [];
  }
}

/**
 * Load sprite sheet assets
 *
 * @param scene - Phaser scene instance
 * @param assets - Aggregated assets from AnimationManager
 */
export function loadAnimationSprites(scene: Phaser.Scene, assets: AggregatedAssets): void {
  for (const sheet of assets.spritesheets) {
    // Use key and path directly from assets() - already properly formatted
    const textureKey = sheet.key;
    const fullPath = `/webgl/${sheet.path}`;

    // Check if already loaded
    if (scene.textures.exists(textureKey)) {
      continue;
    }

    scene.load.image(textureKey, fullPath);
  }
}

/**
 * Load sound effect assets
 *
 * @param scene - Phaser scene instance
 * @param assets - Aggregated assets from AnimationManager
 */
export function loadAnimationSoundEffects(scene: Phaser.Scene, assets: AggregatedAssets): void {
  for (const se of assets.soundEffects) {
    // Use key and path directly from assets() - already properly formatted
    const audioKey = se.key;
    const fullPath = `/webgl/${se.path}`;

    // Check if already loaded
    if (scene.cache.audio.exists(audioKey)) {
      continue;
    }

    scene.load.audio(audioKey, fullPath);
  }
}

/**
 * Load all animation assets (convenience function)
 *
 * Call this in PreloaderScene.preload() to load all animation assets.
 *
 * @param scene - Phaser scene instance
 * @param assets - Aggregated assets from AnimationManager
 */
export function loadAllAnimationAssets(scene: Phaser.Scene, assets: AggregatedAssets): void {
  loadAnimationSprites(scene, assets);
  loadAnimationSoundEffects(scene, assets);
}
