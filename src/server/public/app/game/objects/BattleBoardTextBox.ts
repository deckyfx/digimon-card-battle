import Phaser from "phaser";
import { FONTS } from "../loaders/fontAssets";
import type { CardOwner } from "./BattleBoardTypes";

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
}

/**
 * BattleBoardTextBox
 * Reusable text display component for the battle board
 * Handles positioning, styling, and lifecycle management
 */
export class BattleBoardTextBox extends Phaser.GameObjects.Text {
  private zone: TextBoxZone;
  private owner: TextBoxOwner;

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
      case "warning":
        this.setColor("#ffff00"); // Yellow for warnings
        break;
      case "critical":
        this.setColor("#ff0000"); // Red for critical/errors
        break;
      case "normal":
      default:
        this.setColor("#ffffff"); // White (normal state)
        break;
    }
  }

  // Note: Use Phaser's built-in setText() method to update text content
  // No need for a wrapper since the parent class already provides this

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
