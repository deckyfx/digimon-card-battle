import Phaser from "phaser";

/**
 * TurnCard
 * Interactive card for turn order selection
 * Shows card back when face down, flips to show "1st Turn" or "2nd Turn" text when clicked
 */
export class TurnCard extends Phaser.GameObjects.Container {
  private cardBack: Phaser.GameObjects.Image;
  private cardFront: Phaser.GameObjects.Graphics;
  private turnText: Phaser.GameObjects.Text;
  private isFaceDown: boolean = true;
  private turnOrder: "1st" | "2nd";
  private isInteractive: boolean = true;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    turnOrder: "1st" | "2nd"
  ) {
    super(scene, x, y);

    this.turnOrder = turnOrder;

    // Create card back (initially visible)
    this.cardBack = scene.add.image(0, 0, "assets/cards/back.png");
    this.cardBack.setDisplaySize(150, 210); // Standard card size
    this.add(this.cardBack);

    // Create card front (initially hidden)
    this.cardFront = scene.add.graphics();
    this.cardFront.fillStyle(0xffffff, 1);
    this.cardFront.fillRoundedRect(-75, -105, 150, 210, 10);
    this.cardFront.lineStyle(4, 0x333333, 1);
    this.cardFront.strokeRoundedRect(-75, -105, 150, 210, 10);
    this.cardFront.setVisible(false);
    this.add(this.cardFront);

    // Create turn order text (initially hidden)
    this.turnText = scene.add.text(0, 0, `${turnOrder}\nTurn`, {
      fontSize: "32px",
      color: "#333333",
      fontStyle: "bold",
      align: "center",
    });
    this.turnText.setOrigin(0.5, 0.5);
    this.turnText.setVisible(false);
    this.add(this.turnText);

    // Make interactive
    this.setSize(150, 210);
    this.setInteractive();

    // Click handler
    this.on("pointerdown", () => {
      if (this.isInteractive && this.isFaceDown) {
        this.flip();
      }
    });

    // Hover effects
    this.on("pointerover", () => {
      if (this.isInteractive && this.isFaceDown) {
        this.setScale(1.05);
        scene.input.setDefaultCursor("pointer");
      }
    });

    this.on("pointerout", () => {
      this.setScale(1);
      scene.input.setDefaultCursor("default");
    });

    scene.add.existing(this);
  }

  /**
   * Flip the card to show turn order
   */
  flip(): void {
    if (!this.isFaceDown) return;

    this.isFaceDown = false;

    // Animate flip - shrink to 0
    this.scene.tweens.add({
      targets: this,
      scaleX: 0,
      duration: 150,
      ease: "Power2",
      onComplete: () => {
        // Check if scene still exists (card might be destroyed)
        if (!this.scene || !this.active) {
          return;
        }

        // Switch to front
        this.cardBack.setVisible(false);
        this.cardFront.setVisible(true);
        this.turnText.setVisible(true);

        // Flip back to normal - expand to 1
        this.scene.tweens.add({
          targets: this,
          scaleX: 1,
          duration: 150,
          ease: "Power2",
          onComplete: () => {
            // Check if scene still exists
            if (!this.scene || !this.active) {
              return;
            }

            // Emit event AFTER animation completes
            this.emit("flipped", this.turnOrder);
          },
        });
      },
    });
  }

  /**
   * Disable interaction
   */
  disableInteraction(): void {
    this.isInteractive = false;
    this.disableInteractive();
  }

  /**
   * Enable interaction
   */
  enableInteraction(): void {
    this.isInteractive = true;
    this.setInteractive();
  }

  /**
   * Get turn order
   */
  getTurnOrder(): "1st" | "2nd" {
    return this.turnOrder;
  }

  /**
   * Check if face down
   */
  isFaceDownCard(): boolean {
    return this.isFaceDown;
  }

  /**
   * Clean up when destroyed
   */
  override destroy(fromScene?: boolean): void {
    // Kill any running tweens on this object to prevent callbacks after destruction
    if (this.scene && this.scene.tweens) {
      this.scene.tweens.killTweensOf(this);
    }

    // Call parent destroy
    super.destroy(fromScene);
  }
}
