import Phaser from "phaser";

/**
 * Zone configuration for DP indicator positioning
 */
export interface DPIndicatorZone {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * BattleBoardDPIndicator
 * Single DP indicator circle that can be filled/unfilled
 * Used to visualize DP count in active area (8 indicators total)
 */
export class BattleBoardDPIndicator extends Phaser.GameObjects.Graphics {
  private zone: DPIndicatorZone;
  private filled: boolean = false;
  private radius: number = 6;

  /**
   * Create DP indicator
   * @param scene - Phaser scene
   * @param zone - Zone configuration for positioning
   */
  constructor(scene: Phaser.Scene, zone: DPIndicatorZone) {
    super(scene);
    this.zone = zone;

    // Add to scene
    scene.add.existing(this);

    // Initial render (unfilled)
    this.render();
  }

  /**
   * Render the indicator circle
   */
  private render(): void {
    this.clear();

    const centerX = this.zone.x + this.zone.width / 2;
    const centerY = this.zone.y + this.zone.height / 2;

    if (this.filled) {
      // Filled circle (active DP)
      this.fillStyle(0x00ff00, 1); // Green
      this.fillCircle(centerX, centerY, this.radius);
    } else {
      // Empty circle (inactive DP)
      this.fillStyle(0x666666, 1); // Gray
      this.fillCircle(centerX, centerY, this.radius);
    }
  }

  /**
   * Set indicator filled state
   * @param filled - Whether indicator should be filled
   */
  public setFilled(filled: boolean): void {
    if (this.filled === filled) {
      return;
    }

    this.filled = filled;
    this.render();
  }

  /**
   * Get current filled state
   */
  public isFilled(): boolean {
    return this.filled;
  }

  /**
   * Get the zone configuration
   */
  public getZone(): DPIndicatorZone {
    return this.zone;
  }
}
