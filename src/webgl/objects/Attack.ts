import Phaser from "phaser";
import { BattleAnimations } from "../helpers/BattleAnimations";
import type { AttackType } from "../helpers/BattleAnimations";

/**
 * Attack Object - Animation display for battle attacks
 *
 * Renders all 3 attack types (circle, triangle, cross) and animates them sliding
 * into center position. Only the selected attack is displayed after animation.
 *
 * After slide-in animation completes, triggers RMMV attack animation.
 *
 * Usage:
 * - Player attack: Circle slides from bottom
 * - Opponent attack: Circle slides from top
 * - Triangle always slides from left
 * - Cross always slides from right
 */
export class Attack extends Phaser.GameObjects.Container {
  // Static positions for Attack objects on BattleBoard
  public static readonly PLAYER_POSITION = { x: 640, y: 500 };
  public static readonly OPPONENT_POSITION = { x: 640, y: 220 };

  // Attack images
  private circleImage: Phaser.GameObjects.Image;
  private triangleImage: Phaser.GameObjects.Image;
  private crossImage: Phaser.GameObjects.Image;

  // Owner type (determines circle slide direction)
  private owner: "player" | "opponent";

  // Battle animations helper
  private battleAnims: BattleAnimations;

  // Animation offsets
  private readonly SLIDE_OFFSET = 200; // Distance to slide from
  private readonly SLIDE_DURATION = 300; // Animation duration in ms

  constructor(scene: Phaser.Scene, x: number, y: number, owner: "player" | "opponent") {
    super(scene, x, y);

    this.owner = owner;

    // Initialize battle animations helper
    this.battleAnims = new BattleAnimations(scene);

    // Create attack images (all hidden initially)
    this.circleImage = scene.add.image(0, 0, "attack-circle");
    this.circleImage.setOrigin(0.5, 0.5);
    this.circleImage.setVisible(false);

    this.triangleImage = scene.add.image(0, 0, "attack-triangle");
    this.triangleImage.setOrigin(0.5, 0.5);
    this.triangleImage.setVisible(false);

    this.crossImage = scene.add.image(0, 0, "attack-cross");
    this.crossImage.setOrigin(0.5, 0.5);
    this.crossImage.setVisible(false);

    // Add to container
    this.add([this.circleImage, this.triangleImage, this.crossImage]);

    // Add to scene
    scene.add.existing(this);

    console.log(`✅ [Attack-${owner}] Created at (${x}, ${y})`);
  }

  /**
   * Animate attack selection with slide-in effect, then trigger RMMV animation
   * @param attackType - Selected attack type to display
   * @returns Promise that resolves when both animations complete
   */
  public async animateAttack(attackType: AttackType): Promise<void> {
    console.log(`🎬 [Attack-${this.owner}] Animating attack: ${attackType}`);

    // Step 1: Slide-in animation (UI indicator)
    await this.playSlideInAnimation(attackType);

    // Step 2: Play RMMV attack animation
    await this.playRMMVAttackAnimation(attackType);

    console.log(`✅ [Attack-${this.owner}] Attack animation complete: ${attackType}`);
  }

  /**
   * Play slide-in animation (existing UI animation)
   */
  private playSlideInAnimation(attackType: AttackType): Promise<void> {
    return new Promise((resolve) => {
      // Reset positions and visibility
      this.reset();

      // Set starting positions based on slide direction
      const circleStartY = this.owner === "player" ? this.SLIDE_OFFSET : -this.SLIDE_OFFSET;
      this.triangleImage.setPosition(-this.SLIDE_OFFSET, 0);
      this.crossImage.setPosition(this.SLIDE_OFFSET, 0);
      this.circleImage.setPosition(0, circleStartY);

      // Make all images visible
      this.triangleImage.setVisible(true);
      this.crossImage.setVisible(true);
      this.circleImage.setVisible(true);

      // Animate all three sliding to center (0, 0)
      this.scene.tweens.add({
        targets: this.triangleImage,
        x: 0,
        duration: this.SLIDE_DURATION,
        ease: "Power2",
      });

      this.scene.tweens.add({
        targets: this.crossImage,
        x: 0,
        duration: this.SLIDE_DURATION,
        ease: "Power2",
      });

      this.scene.tweens.add({
        targets: this.circleImage,
        y: 0,
        duration: this.SLIDE_DURATION,
        ease: "Power2",
        onComplete: () => {
          // After slide-in, hide non-selected attacks
          this.showSelectedAttack(attackType);
          console.log(`✅ [Attack-${this.owner}] Slide-in complete: ${attackType}`);
          resolve();
        },
      });
    });
  }

  /**
   * Play RMMV attack animation
   */
  private async playRMMVAttackAnimation(attackType: AttackType): Promise<void> {
    try {
      // Get world position for animation
      const worldPos = this.getWorldPosition();

      console.log(`🎬 [Attack-${this.owner}] Playing RMMV animation at (${worldPos.x}, ${worldPos.y})`);

      // Play attack animation at this position
      await this.battleAnims.playAttackAnimation(attackType, worldPos);
    } catch (error) {
      console.warn(`[Attack-${this.owner}] RMMV animation failed:`, error);
      // Continue even if animation fails (graceful degradation)
    }
  }

  /**
   * Get world position of this attack container
   */
  private getWorldPosition(): { x: number; y: number } {
    // Get the transform matrix to convert local coords to world coords
    const worldMatrix = this.getWorldTransformMatrix();
    return {
      x: worldMatrix.tx,
      y: worldMatrix.ty,
    };
  }

  /**
   * Show only the selected attack, hide others
   */
  private showSelectedAttack(attackType: "circle" | "triangle" | "cross"): void {
    this.circleImage.setVisible(attackType === "circle");
    this.triangleImage.setVisible(attackType === "triangle");
    this.crossImage.setVisible(attackType === "cross");

    console.log(`✅ [Attack-${this.owner}] Displaying: ${attackType}`);
  }

  /**
   * Reset attack state - hide all attacks and reset positions
   */
  public reset(): void {
    // Stop any ongoing tweens
    this.scene.tweens.killTweensOf([this.circleImage, this.triangleImage, this.crossImage]);

    // Reset positions to center
    this.circleImage.setPosition(0, 0);
    this.triangleImage.setPosition(0, 0);
    this.crossImage.setPosition(0, 0);

    // Hide all attacks
    this.circleImage.setVisible(false);
    this.triangleImage.setVisible(false);
    this.crossImage.setVisible(false);

    console.log(`🔄 [Attack-${this.owner}] Reset`);
  }

  /**
   * Clean up resources
   */
  public override destroy(fromScene?: boolean): void {
    this.circleImage.destroy();
    this.triangleImage.destroy();
    this.crossImage.destroy();
    super.destroy(fromScene);
  }
}
