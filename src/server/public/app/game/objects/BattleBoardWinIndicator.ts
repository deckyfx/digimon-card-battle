import Phaser from "phaser";

/**
 * Zone configuration for win indicator positioning
 */
export interface WinIndicatorZone {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * BattleBoardWinIndicator
 * Single win indicator that can be filled/unfilled
 * Used to visualize win count in battle (3 indicators total per player)
 */
export class BattleBoardWinIndicator extends Phaser.GameObjects.Graphics {
  private zone: WinIndicatorZone;
  private filled: boolean = false;

  /**
   * Create win indicator
   * @param scene - Phaser scene
   * @param zone - Zone configuration for positioning
   */
  constructor(scene: Phaser.Scene, zone: WinIndicatorZone) {
    super(scene);
    this.zone = zone;

    // Add to scene
    scene.add.existing(this);

    // Initial render (unfilled)
    this.render();
  }

  /**
   * Render the indicator rectangle
   */
  private render(): void {
    this.clear();

    if (this.filled) {
      // Filled state (win achieved) - bright green
      this.fillStyle(0x00ff00, 1);
      this.fillRect(this.zone.x, this.zone.y, this.zone.width, this.zone.height);
    } else {
      // Empty state (no win) - dark gray
      this.fillStyle(0x333333, 1);
      this.fillRect(this.zone.x, this.zone.y, this.zone.width, this.zone.height);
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
  public getZone(): WinIndicatorZone {
    return this.zone;
  }
}
