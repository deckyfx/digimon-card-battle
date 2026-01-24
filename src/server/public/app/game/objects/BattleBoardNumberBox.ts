import Phaser from "phaser";
import { FONTS } from "../loaders/fontAssets";
import type { TextBoxZone, TextBoxOwner, TextBoxOptions } from "./BattleBoardTextBox";

/**
 * Number box options with warning thresholds
 */
export interface NumberBoxOptions extends TextBoxOptions {
  /**
   * Enable low-count warning colors
   * When enabled:
   * - value <= warningThreshold: yellow
   * - value === 0: red
   * - otherwise: white (default)
   */
  enableWarning?: boolean;

  /**
   * Threshold for warning color (default: 10)
   * When value <= this threshold, text turns yellow
   */
  warningThreshold?: number;

  /**
   * Custom color for normal state (default: "#ffffff")
   */
  normalColor?: string;

  /**
   * Custom color for warning state (default: "#ffff00" yellow)
   */
  warningColor?: string;

  /**
   * Custom color for critical/zero state (default: "#ff0000" red)
   */
  criticalColor?: string;
}

/**
 * BattleBoardNumberBox
 * Specialized text display for numbers with animated counting
 * When value changes, animates from old to new value
 * Supports low-count warning colors (yellow <= 10, red at 0)
 */
export class BattleBoardNumberBox extends Phaser.GameObjects.Text {
  private zone: TextBoxZone;
  private owner: TextBoxOwner;
  private currentValue: number = 0;
  private displayValue: number = 0;
  private countTween?: Phaser.Tweens.Tween;

  // Warning system configuration
  private enableWarning: boolean = false;
  private warningThreshold: number = 10;
  private normalColor: string = "#ffffff";
  private warningColor: string = "#ffff00"; // Yellow
  private criticalColor: string = "#ff0000"; // Red

  /**
   * Create a new number box
   * @param scene - Phaser scene
   * @param zone - Zone configuration for positioning
   * @param owner - Who owns this number box (player, opponent, or neutral)
   * @param initialValue - Initial number value (default: 0)
   * @param options - Optional styling and positioning options
   */
  constructor(
    scene: Phaser.Scene,
    zone: TextBoxZone,
    owner: TextBoxOwner,
    initialValue: number = 0,
    options: NumberBoxOptions = {},
  ) {
    // Destructure options with defaults
    const {
      fontSize = "24px",
      fontFamily = FONTS.NUMBERS, // Use Rajdhani for numbers by default
      align = "center",
      offsetX = 0,
      offsetY = 0,
      enableWarning = false,
      warningThreshold = 10,
      normalColor = "#ffffff",
      warningColor = "#ffff00",
      criticalColor = "#ff0000",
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

    // Determine initial color (warning system overrides owner color if enabled)
    const initialColor = enableWarning
      ? BattleBoardNumberBox.getWarningColorStatic(
          initialValue,
          warningThreshold,
          normalColor,
          warningColor,
          criticalColor,
        )
      : BattleBoardNumberBox.getColorForOwner(owner);

    // Create text at calculated position (must call super before accessing this)
    super(scene, posX, posY, initialValue.toString(), {
      fontFamily,
      fontSize,
      color: initialColor,
      align,
    });

    // Store warning configuration (after super call)
    this.enableWarning = enableWarning;
    this.warningThreshold = warningThreshold;
    this.normalColor = normalColor;
    this.warningColor = warningColor;
    this.criticalColor = criticalColor;

    this.zone = zone;
    this.owner = owner;
    this.currentValue = initialValue;
    this.displayValue = initialValue;

    // Set origin based on alignment
    this.setOrigin(originX, 0.5);

    // Add to scene
    scene.add.existing(this);
  }

  /**
   * Static helper to get warning color (used before super() call)
   * @param value - Number value to check
   * @param warningThreshold - Threshold value
   * @param normalColor - Normal color
   * @param warningColor - Warning color
   * @param criticalColor - Critical color
   * @returns Color hex string
   */
  private static getWarningColorStatic(
    value: number,
    warningThreshold: number,
    normalColor: string,
    warningColor: string,
    criticalColor: string,
  ): string {
    // Critical: value is 0
    if (value === 0) {
      return criticalColor;
    }

    // Warning: value is low (1-10 by default)
    if (value > 0 && value <= warningThreshold) {
      return warningColor;
    }

    // Normal: value is above threshold
    return normalColor;
  }

  /**
   * Get the appropriate color based on value and warning thresholds
   * Only applies if enableWarning is true
   * @param value - Number value to check
   * @returns Color hex string
   */
  private getWarningColor(value: number): string {
    if (!this.enableWarning) {
      return this.normalColor;
    }

    return BattleBoardNumberBox.getWarningColorStatic(
      value,
      this.warningThreshold,
      this.normalColor,
      this.warningColor,
      this.criticalColor,
    );
  }

  /**
   * Update text color based on current value
   * Called automatically during value updates if warning is enabled
   */
  private updateWarningColor(): void {
    if (this.enableWarning) {
      const color = this.getWarningColor(Math.floor(this.displayValue));
      this.setColor(color);
    }
  }

  /**
   * Get text color based on owner
   * @param owner - Number box owner
   * @returns Color hex string
   */
  private static getColorForOwner(owner: TextBoxOwner): string {
    switch (owner) {
      case "player":
        return "#00ff00"; // Green for player
      case "opponent":
        return "#ff6666"; // Red for opponent
      case "neutral":
        return "#ffffff"; // White for neutral
      default:
        return "#ffffff";
    }
  }

  /**
   * Update the number with animated counting
   * Smoothly counts from current value to new value
   * @param newValue - New number to display
   * @param duration - Animation duration in milliseconds (default: 300ms)
   * @param instant - Skip animation and set value instantly (default: false)
   */
  public updateValue(newValue: number, duration: number = 300, instant: boolean = false): void {
    // If same value, no need to animate
    if (newValue === this.currentValue) {
      return;
    }

    // Cancel any existing tween
    if (this.countTween) {
      this.countTween.stop();
      this.countTween = undefined;
    }

    // Store new target value
    const oldValue = this.currentValue;
    this.currentValue = newValue;

    // Instant update (no animation)
    if (instant || duration <= 0) {
      this.displayValue = newValue;
      this.setText(Math.floor(newValue).toString());
      this.updateWarningColor(); // Update color for instant change
      return;
    }

    // Animate counting from old to new value
    this.countTween = this.scene.tweens.addCounter({
      from: oldValue,
      to: newValue,
      duration,
      ease: "Cubic.easeOut",
      onUpdate: (tween) => {
        const value = tween.getValue();
        this.displayValue = value ?? newValue;
        this.setText(Math.floor(this.displayValue).toString());
        this.updateWarningColor(); // Update color during animation
      },
      onComplete: () => {
        // Ensure final value is exact
        this.displayValue = newValue;
        this.setText(Math.floor(newValue).toString());
        this.updateWarningColor(); // Update color at end
        this.countTween = undefined;
      },
    });
  }

  /**
   * Get the current value (may be mid-animation)
   */
  public getCurrentValue(): number {
    return this.currentValue;
  }

  /**
   * Get the current displayed value (mid-animation value)
   */
  public getDisplayValue(): number {
    return this.displayValue;
  }

  /**
   * Get the current zone configuration
   */
  public getZone(): TextBoxZone {
    return this.zone;
  }

  /**
   * Get the owner of this number box
   */
  public getOwner(): TextBoxOwner {
    return this.owner;
  }

  /**
   * Enable or disable warning color system
   * @param enabled - Whether to enable warning colors
   */
  public setWarningEnabled(enabled: boolean): void {
    this.enableWarning = enabled;
    this.updateWarningColor(); // Apply immediately
  }

  /**
   * Update warning threshold
   * @param threshold - New threshold value (e.g., 10)
   */
  public setWarningThreshold(threshold: number): void {
    this.warningThreshold = threshold;
    this.updateWarningColor(); // Apply immediately
  }

  /**
   * Update the font size
   * @param fontSize - New font size (e.g., "18px", "24px")
   */
  public updateFontSize(fontSize: string): void {
    this.setFontSize(fontSize);
  }

  /**
   * Update the color (disables warning system)
   * @param color - New color hex string
   */
  public updateColor(color: string): void {
    this.setColor(color);
  }

  /**
   * Stop any running animation and destroy
   */
  public override destroy(fromScene?: boolean): void {
    if (this.countTween) {
      this.countTween.stop();
      this.countTween = undefined;
    }
    super.destroy(fromScene);
  }
}
