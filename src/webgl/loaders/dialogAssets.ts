import Phaser from "phaser";

/**
 * Dialog Asset Loader
 * Centralized loading for dialog UI assets
 */

/**
 * Load 9-patch dialog assets
 * @param scene - Phaser scene to load assets into
 */
export function loadDialog9Patches(scene: Phaser.Scene): void {
  // Load all 9 patches for dialog box (3x3 grid)
  // Row 0 (top)
  scene.load.image("dialog-0-0", "/webgl/assets/dialog-9patches/dialog-0-0.png");
  scene.load.image("dialog-0-1", "/webgl/assets/dialog-9patches/dialog-0-1.png");
  scene.load.image("dialog-0-2", "/webgl/assets/dialog-9patches/dialog-0-2.png");

  // Row 1 (middle)
  scene.load.image("dialog-1-0", "/webgl/assets/dialog-9patches/dialog-1-0.png");
  scene.load.image("dialog-1-1", "/webgl/assets/dialog-9patches/dialog-1-1.png");
  scene.load.image("dialog-1-2", "/webgl/assets/dialog-9patches/dialog-1-2.png");

  // Row 2 (bottom)
  scene.load.image("dialog-2-0", "/webgl/assets/dialog-9patches/dialog-2-0.png");
  scene.load.image("dialog-2-1", "/webgl/assets/dialog-9patches/dialog-2-1.png");
  scene.load.image("dialog-2-2", "/webgl/assets/dialog-9patches/dialog-2-2.png");
}

/**
 * Load all dialog-related assets
 * @param scene - Phaser scene to load assets into
 */
export function loadAllDialogAssets(scene: Phaser.Scene): void {
  loadDialog9Patches(scene);
}
