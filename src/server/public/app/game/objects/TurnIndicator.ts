import Phaser from "phaser";
import { UI_ZONES } from "./BattleBoardZones";

/**
 * TurnIndicator - Visual indicator for whose turn it is
 *
 * Features:
 * - Renders the "1ST ATTACK" image
 * - Tweens between player and opponent turn zones
 * - Smooth animation when turn changes
 */
export class TurnIndicator extends Phaser.GameObjects.Image {
  private targetY: number = 0;
  private activeTween?: Phaser.Tweens.Tween;

  /**
   * Create a turn indicator
   * @param scene - Phaser scene
   * @param x - X position
   * @param y - Y position
   */
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "1stattck");

    // Set origin to center
    this.setOrigin(0.5, 0.5);

    // Set initial scale
    this.setDisplaySize(80, 160); // Adjust size as needed

    // Add to scene
    scene.add.existing(this);

    this.targetY = y;
  }

  /**
   * Move indicator to new position with tween animation
   * @param targetY - Target Y position
   * @param duration - Animation duration in milliseconds
   */
  public moveTo(targetY: number, duration: number = 500): void {
    this.targetY = targetY;

    // Stop previous tween if exists
    if (this.activeTween) {
      this.activeTween.stop();
    }

    // Create new tween
    this.activeTween = this.scene.tweens.add({
      targets: this,
      y: targetY,
      duration: duration,
      ease: "Cubic.easeOut",
      onComplete: () => {
        this.activeTween = undefined;
      },
    });
  }

  /**
   * Get current target Y position
   */
  public getTargetY(): number {
    return this.targetY;
  }
}
