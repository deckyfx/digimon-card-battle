import Phaser from "phaser";

/**
 * Card Asset Loader
 * Centralized loading for all card-related assets
 */

/**
 * Load all card images (backs and faces)
 * @param scene - Phaser scene to load assets into
 * @param cardRange - Range of card IDs to load (default: 0-300)
 */
export function loadCardImages(
  scene: Phaser.Scene,
  cardRange: { min: number; max: number } = { min: 0, max: 300 }
): void {
  // Load card back
  scene.load.image("assets/cards/back.png", "/webgl/assets/cards/back.png");

  // Load card faces
  for (let i = cardRange.min; i <= cardRange.max; i++) {
    const cardId = i.toString().padStart(3, "0");
    scene.load.image(`assets/cards/${cardId}.png`, `/webgl/assets/cards/${cardId}.png`);
  }
}

/**
 * Load all card rank badge icons (left side)
 * @param scene - Phaser scene to load assets into
 */
export function loadTypeBadges(scene: Phaser.Scene): void {
  scene.load.svg("assets/icons/badge-r.svg", "/webgl/assets/icons/badge-r.svg");
  scene.load.svg("assets/icons/badge-c.svg", "/webgl/assets/icons/badge-c.svg");
  scene.load.svg("assets/icons/badge-u.svg", "/webgl/assets/icons/badge-u.svg");
  scene.load.svg("assets/icons/badge-a.svg", "/webgl/assets/icons/badge-a.svg");
  scene.load.svg("assets/icons/badge-rp.svg", "/webgl/assets/icons/badge-rp.svg");
}

/**
 * Load all card modifier icons (right side)
 * @param scene - Phaser scene to load assets into
 */
export function loadModifierIcons(scene: Phaser.Scene): void {
  scene.load.svg("assets/icons/icon-fire.svg", "/webgl/assets/icons/icon-fire.svg");
  scene.load.svg("assets/icons/icon-ice.svg", "/webgl/assets/icons/icon-ice.svg");
  scene.load.svg("assets/icons/icon-nature.svg", "/webgl/assets/icons/icon-nature.svg");
  scene.load.svg("assets/icons/icon-darkness.svg", "/webgl/assets/icons/icon-darkness.svg");
  scene.load.svg("assets/icons/icon-rare.svg", "/webgl/assets/icons/icon-rare.svg");
  scene.load.svg("assets/icons/icon-digivolve.svg", "/webgl/assets/icons/icon-digivolve.svg");
  scene.load.svg("assets/icons/icon-option.svg", "/webgl/assets/icons/icon-option.svg");
}

/**
 * Load all badge select icons (OK, Half, Quarter)
 * @param scene - Phaser scene to load assets into
 */
export function loadBadgeSelectIcons(scene: Phaser.Scene): void {
  scene.load.svg("assets/icons/badge-select-ok.svg", "/webgl/assets/icons/badge-select-ok.svg");
  scene.load.svg("assets/icons/badge-select-half.svg", "/webgl/assets/icons/badge-select-half.svg");
  scene.load.svg("assets/icons/badge-select-quarter.svg", "/webgl/assets/icons/badge-select-quarter.svg");
}

/**
 * Load all card frame images (specialty-based borders)
 * @param scene - Phaser scene to load assets into
 */
export function loadCardFrames(scene: Phaser.Scene): void {
  scene.load.image("assets/card-frames/card-fire.png", "/webgl/assets/card-frames/card-fire.png");
  scene.load.image("assets/card-frames/card-ice.png", "/webgl/assets/card-frames/card-ice.png");
  scene.load.image("assets/card-frames/card-nature.png", "/webgl/assets/card-frames/card-nature.png");
  scene.load.image("assets/card-frames/card-darkness.png", "/webgl/assets/card-frames/card-darkness.png");
  scene.load.image("assets/card-frames/card-rare.png", "/webgl/assets/card-frames/card-rare.png");
  scene.load.image("assets/card-frames/card-option.png", "/webgl/assets/card-frames/card-option.png");
}

/**
 * Load all card-related assets
 * @param scene - Phaser scene to load assets into
 * @param cardRange - Optional range of card IDs to load
 */
export function loadAllCardAssets(
  scene: Phaser.Scene,
  cardRange?: { min: number; max: number }
): void {
  loadCardImages(scene, cardRange);
  loadTypeBadges(scene);
  loadModifierIcons(scene);
  loadBadgeSelectIcons(scene);
  loadCardFrames(scene);
}
