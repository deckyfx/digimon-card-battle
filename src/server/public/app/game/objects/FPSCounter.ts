import Phaser from "phaser";

/**
 * FPSCounter - Reusable FPS display object
 *
 * Features:
 * - Shows current FPS in top-left corner
 * - Updates every frame
 * - Always renders on top (depth 9999)
 * - Green text on semi-transparent black background
 */
export class FPSCounter extends Phaser.GameObjects.Text {
  /**
   * Create FPSCounter object
   * @param scene - Phaser scene
   */
  constructor(scene: Phaser.Scene) {
    super(scene, 10, 10, "FPS: 60", {
      fontSize: "14px",
      fontFamily: "Arial",
      color: "#00ff00",
      backgroundColor: "#00000088",
      padding: { x: 10, y: 5 },
    });

    // Always render on top
    this.setDepth(9999);

    // Add to scene
    scene.add.existing(this);

    console.log("📊 [FPSCounter] Created");
  }

  /**
   * Update FPS display
   * Call this in the scene's update() method
   */
  public updateFPS(): void {
    const fps = Math.round(this.scene.game.loop.actualFps);
    this.setText(`FPS: ${fps}`);
  }

  /**
   * Cleanup
   */
  public override destroy(fromScene?: boolean): void {
    console.log("📊 [FPSCounter] Destroyed");
    super.destroy(fromScene);
  }
}
