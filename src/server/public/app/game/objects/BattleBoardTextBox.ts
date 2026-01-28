import Phaser from "phaser";
import { WarningLevel } from "@src/types/ui";
import { FONTS } from "../loaders/fontAssets";
import type { CardOwner } from "@game/types";

/**
 * Zone configuration for text box positioning
 */
export interface TextBoxZone {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Text box owner type - extends CardOwner with neutral for info areas
 */
export type TextBoxOwner = CardOwner | "neutral";

/**
 * Text box alignment options
 */
export interface TextBoxOptions {
  fontSize?: string; // e.g., "18px", "24px"
  fontFamily?: string; // Font family name
  align?: "left" | "center" | "right"; // Text alignment
  offsetX?: number; // Additional X offset from zone position (e.g., padding)
  offsetY?: number; // Additional Y offset from zone position
  peekDirection?: "top" | "bottom" | "none"; // Slide-in animation direction
}

/**
 * BattleBoardTextBox
 * Reusable text display component for the battle board
 * Handles positioning, styling, and lifecycle management
 */
export class BattleBoardTextBox extends Phaser.GameObjects.Text {
  private zone: TextBoxZone;
  private owner: TextBoxOwner;
  private peekDirection: "top" | "bottom" | "none";
  private originalY: number;
  private animationTween?: Phaser.Tweens.Tween;

  /**
   * Create a new text box
   * @param scene - Phaser scene
   * @param zone - Zone configuration for positioning
   * @param owner - Who owns this text box (player, opponent, or neutral)
   * @param initialText - Initial text to display (default: "")
   * @param options - Optional styling and positioning options
   */
  constructor(
    scene: Phaser.Scene,
    zone: TextBoxZone,
    owner: TextBoxOwner,
    initialText: string = "",
    options: TextBoxOptions = {},
  ) {
    // Destructure options with defaults
    const {
      fontSize = "18px",
      fontFamily = FONTS.UI,
      align = "center",
      offsetX = 0,
      offsetY = 0,
      peekDirection = "none",
    } = options;

    // Calculate position based on alignment
    let posX: number;
    let originX: number;

    switch (align) {
      case "left":
        posX = zone.x + offsetX;
        originX = 0;
        break;
      case "right":
        posX = zone.x + zone.width + offsetX;
        originX = 1;
        break;
      case "center":
      default:
        posX = zone.x + zone.width / 2 + offsetX;
        originX = 0.5;
        break;
    }

    const posY = zone.y + zone.height / 2 + offsetY;

    // Create text at calculated position
    super(scene, posX, posY, initialText, {
      fontFamily,
      fontSize,
      color: BattleBoardTextBox.getColorForOwner(owner),
      align,
    });

    this.zone = zone;
    this.owner = owner;
    this.peekDirection = peekDirection;
    this.originalY = posY;

    // Set origin based on alignment
    this.setOrigin(originX, 0.5);

    // Add to scene
    scene.add.existing(this);
  }

  /**
   * Get text color based on owner
   * All text is white by default, only changes on warning flags
   * @param owner - Text box owner
   * @returns Color hex string
   */
  private static getColorForOwner(owner: TextBoxOwner): string {
    return "#ffffff"; // All text is white by default
  }

  /**
   * Set warning color (yellow for warnings, red for critical)
   * @param level - Warning level: "warning" (yellow) or "critical" (red)
   */
  public setWarning(level: "warning" | "critical" | "normal"): void {
    switch (level) {
      case WarningLevel.Warning:
        this.setColor("#ffff00"); // Yellow for warnings
        break;
      case WarningLevel.Critical:
        this.setColor("#ff0000"); // Red for critical/errors
        break;
      case WarningLevel.Normal:
      default:
        this.setColor("#ffffff"); // White (normal state)
        break;
    }
  }

  /**
   * Set text with optional peek slide-in animation
   * @param text - New text to display
   * @param animated - Whether to animate the text change (default: true if peekDirection is set)
   */
  public setTextAnimated(text: string, animated: boolean = true): void {
    // Check if text actually changed - only animate if different
    if (this.text === text) {
      return; // No change, skip animation
    }

    // Stop any existing animation
    if (this.animationTween) {
      this.animationTween.stop();
      this.animationTween = undefined;
    }

    // Set the text
    this.setText(text);

    // Only animate if peek direction is set and animation is enabled
    if (!animated || this.peekDirection === "none") {
      return;
    }

    // Calculate slide distance and starting position
    const slideDistance = 30; // Pixels to slide
    let startY: number;

    switch (this.peekDirection) {
      case "top":
        // Slide in from above
        startY = this.originalY - slideDistance;
        break;
      case "bottom":
        // Slide in from below
        startY = this.originalY + slideDistance;
        break;
      default:
        return;
    }

    // Set starting position and alpha
    this.y = startY;
    this.setAlpha(0);

    // Animate to original position
    this.animationTween = this.scene.tweens.add({
      targets: this,
      y: this.originalY,
      alpha: 1,
      duration: 300, // 300ms animation
      ease: "Cubic.easeOut",
      onComplete: () => {
        this.animationTween = undefined;
      },
    });
  }

  // Note: Use Phaser's built-in setText() method for instant text updates without animation

  /**
   * Update the font size
   * @param fontSize - New font size (e.g., "18px", "24px")
   */
  public updateFontSize(fontSize: string): void {
    this.setFontSize(fontSize);
  }

  /**
   * Update the color
   * @param color - New color hex string
   */
  public updateColor(color: string): void {
    this.setColor(color);
  }

  /**
   * Get the current zone configuration
   */
  public getZone(): TextBoxZone {
    return this.zone;
  }

  /**
   * Get the owner of this text box
   */
  public getOwner(): TextBoxOwner {
    return this.owner;
  }
}
