import type Phaser from "phaser";

/**
 * Attack Asset Loader
 * Loads attack images (circle, triangle, cross) for battle animations
 */

export interface AttackAssets {
  "attack-circle": string;
  "attack-triangle": string;
  "attack-cross": string;
}

export const ATTACK_ASSETS: AttackAssets = {
  "attack-circle": "/webgl/assets/boards/attack-circle.png",
  "attack-triangle": "/webgl/assets/boards/attack-triangle.png",
  "attack-cross": "/webgl/assets/boards/attack-cross.png",
};

/**
 * Load all attack assets
 */
export function loadAttackAssets(scene: Phaser.Scene): void {
  Object.entries(ATTACK_ASSETS).forEach(([key, path]) => {
    scene.load.image(key, path);
  });

  console.log("📦 [AttackAssets] Queued 3 attack images for loading");
}
