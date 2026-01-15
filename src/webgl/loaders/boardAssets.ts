import Phaser from "phaser";

/**
 * Board Asset Loader
 * Centralized loading for all game board-related assets
 */

/**
 * Load all board layer images (layered rendering approach)
 * @param scene - Phaser scene to load assets into
 */
export function loadBoardLayers(scene: Phaser.Scene): void {
  // Load all 5 board layers
  scene.load.image("board-layer-0", "/webgl/assets/boards/board-layer-0.png");
  scene.load.image("board-layer-1", "/webgl/assets/boards/board-layer-1.png");
  scene.load.image("board-layer-2", "/webgl/assets/boards/board-layer-2.png");
  scene.load.image("board-layer-3", "/webgl/assets/boards/board-layer-3.png");
  scene.load.image("board-layer-4", "/webgl/assets/boards/board-layer-4.png");
}

/**
 * Load board background image (legacy - use loadBoardLayers instead)
 * @param scene - Phaser scene to load assets into
 * @param boardKey - Asset key for the board background
 * @param boardPath - Path to the board background image
 */
export function loadBoardBackground(
  scene: Phaser.Scene,
  boardKey: string = "board-bg",
  boardPath: string = "/webgl/assets/boards/main-board.png"
): void {
  scene.load.image(boardKey, boardPath);
}

/**
 * Load UI overlay images (timers, indicators, etc.)
 * @param scene - Phaser scene to load assets into
 */
export function loadUIOverlays(scene: Phaser.Scene): void {
  // Turn indicator
  scene.load.image("1stattck", "/webgl/assets/boards/1stattck.png");
}

/**
 * Load zone highlight overlays
 * @param scene - Phaser scene to load assets into
 */
export function loadZoneHighlights(scene: Phaser.Scene): void {
  // Example: Load zone highlight graphics
  // scene.load.image("zone-highlight-green", "/webgl/assets/ui/highlight-green.png");
  // scene.load.image("zone-highlight-red", "/webgl/assets/ui/highlight-red.png");
}

/**
 * Load particle effects for board animations
 * @param scene - Phaser scene to load assets into
 */
export function loadBoardParticles(scene: Phaser.Scene): void {
  // Example: Load particle textures
  // scene.load.image("particle-star", "/webgl/assets/particles/star.png");
  // scene.load.image("particle-glow", "/webgl/assets/particles/glow.png");
}

/**
 * Load CardInfo assets
 * @param scene - Phaser scene to load assets into
 */
export function loadCardInfoAssets(scene: Phaser.Scene): void {
  // Card information display panel
  scene.load.image("card-info", "/webgl/assets/boards/card-info.png");
}

/**
 * Load SelectAttack assets
 * @param scene - Phaser scene to load assets into
 */
export function loadSelectAttackAssets(scene: Phaser.Scene): void {
  // Attack selection panels for player and opponent
  scene.load.image("player-attack", "/webgl/assets/boards/player-attack.png");
  scene.load.image("opponent-attack", "/webgl/assets/boards/oponent-attack.png");
}

/**
 * Load all board-related assets
 * @param scene - Phaser scene to load assets into
 */
export function loadAllBoardAssets(scene: Phaser.Scene): void {
  loadBoardLayers(scene);
  loadUIOverlays(scene);
  loadZoneHighlights(scene);
  loadBoardParticles(scene);
  loadCardInfoAssets(scene);
  loadSelectAttackAssets(scene);
}
