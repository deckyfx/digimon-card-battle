import Phaser from "phaser";

/**
 * Font Asset Loader
 * Loads custom fonts for the game
 *
 * Font Families:
 * - Exo2-Light (300): General UI text, player names, deck names
 * - Rajdhani-Medium (500): Numbers, counters, stats
 * - Audiowide-Regular: Headings, important info, phase names
 */

/**
 * Load custom fonts
 * Uses CSS @font-face to load TTF files
 *
 * Note: Fonts must be loaded before text objects use them.
 * Call this early in the preload phase.
 *
 * @param scene - Phaser scene to load fonts into
 */
export function loadCustomFonts(scene: Phaser.Scene): void {
  // Create style element if it doesn't exist
  if (!document.getElementById("custom-game-fonts")) {
    const style = document.createElement("style");
    style.id = "custom-game-fonts";
    style.textContent = `
      @font-face {
        font-family: 'Exo2-Light';
        src: url('/webgl/assets/fonts/Exo2-Light.ttf') format('truetype');
        font-weight: 300;
        font-style: normal;
      }

      @font-face {
        font-family: 'Rajdhani-Medium';
        src: url('/webgl/assets/fonts/Rajdhani-Medium.ttf') format('truetype');
        font-weight: 500;
        font-style: normal;
      }

      @font-face {
        font-family: 'Audiowide-Regular';
        src: url('/webgl/assets/fonts/Audiowide-Regular.ttf') format('truetype');
        font-weight: 400;
        font-style: normal;
      }
    `;
    document.head.appendChild(style);
  }

  // Preload fonts by creating invisible text elements
  const fontFamilies = ["Exo2-Light", "Rajdhani-Medium", "Audiowide-Regular"];
  fontFamilies.forEach((fontFamily) => {
    const testText = document.createElement("span");
    testText.style.fontFamily = fontFamily;
    testText.style.position = "absolute";
    testText.style.left = "-9999px";
    testText.textContent = "Font Loading Test";
    document.body.appendChild(testText);

    // Remove after a short delay
    setTimeout(() => {
      document.body.removeChild(testText);
    }, 100);
  });

  console.log("🔤 [FontLoader] Custom fonts loaded: Exo2-Light, Rajdhani-Medium, Audiowide-Regular");
}

/**
 * Wait for fonts to be ready
 * Returns a promise that resolves when all fonts are loaded
 *
 * @returns Promise that resolves when fonts are ready
 */
export async function waitForFonts(): Promise<void> {
  if ("fonts" in document) {
    try {
      await (document as any).fonts.ready;
      console.log("✅ [FontLoader] All fonts ready");
    } catch (error) {
      console.warn("⚠️ [FontLoader] Font loading error:", error);
    }
  }
}

/**
 * Font family constants for use in text objects
 */
export const FONTS = {
  /** General UI text - Light, modern, readable */
  UI: "Exo2-Light",

  /** Numbers and stats - Bold, angular, perfect for counters */
  NUMBERS: "Rajdhani-Medium",

  /** Headings and important info - Wide, impactful tech font */
  HEADING: "Audiowide-Regular",
} as const;

/**
 * Load all font assets
 * @param scene - Phaser scene to load assets into
 */
export function loadAllFontAssets(scene: Phaser.Scene): void {
  loadCustomFonts(scene);
}
