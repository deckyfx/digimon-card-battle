import Phaser from "phaser";

/**
 * Card Asset Loader
 * Centralized loading for all card-related assets
 */

/**
 * Load all card images (backs and faces)
 * @param scene - Phaser scene to load assets into
 * @param cardRange - Range of card IDs to load (default: 0-100)
 */
export function loadCardImages(
  scene: Phaser.Scene,
  cardRange: { min: number; max: number } = { min: 0, max: 100 }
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
 * Load all card type badge icons
 * @param scene - Phaser scene to load assets into
 */
export function loadTypeBadges(scene: Phaser.Scene): void {
  scene.load.svg("assets/icons/badge-r.svg", "/webgl/assets/icons/badge-r.svg");
  scene.load.svg("assets/icons/badge-c.svg", "/webgl/assets/icons/badge-c.svg");
  scene.load.svg("assets/icons/badge-rp.svg", "/webgl/assets/icons/badge-rp.svg");
  scene.load.svg("assets/icons/badge-digivolve.svg", "/webgl/assets/icons/badge-digivolve.svg");
  scene.load.svg("assets/icons/badge-option.svg", "/webgl/assets/icons/badge-option.svg");
}

/**
 * Load all card specialty icons
 * @param scene - Phaser scene to load assets into
 */
export function loadSpecialtyIcons(scene: Phaser.Scene): void {
  scene.load.svg("assets/icons/specialty-fire.svg", "/webgl/assets/icons/specialty-fire.svg");
  scene.load.svg("assets/icons/specialty-ice.svg", "/webgl/assets/icons/specialty-ice.svg");
  scene.load.svg("assets/icons/specialty-nature.svg", "/webgl/assets/icons/specialty-nature.svg");
  scene.load.svg("assets/icons/specialty-darkness.svg", "/webgl/assets/icons/specialty-darkness.svg");
  scene.load.svg("assets/icons/specialty-rare.svg", "/webgl/assets/icons/specialty-rare.svg");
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
  loadSpecialtyIcons(scene);
  loadBadgeSelectIcons(scene);
}
