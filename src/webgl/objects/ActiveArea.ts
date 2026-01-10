import Phaser from "phaser";

/**
 * Area definitions for Player 1 Active Area layout
 */
const AREAS_P1 = {
  // Add areas here as you identify them
} as const;

/**
 * Area definitions for Player 2 Active Area layout
 */
const AREAS_P2 = {
  // Add areas here as you identify them
} as const;

/**
 * ActiveArea - Active battle area for each player
 */
export class ActiveArea extends Phaser.GameObjects.Container {
  private backgroundImage!: Phaser.GameObjects.Image;
  private dragStartPos?: { x: number; y: number };
  private areaRectangles: Phaser.GameObjects.Rectangle[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    public playerId: number,
    public isLeft: boolean = true
  ) {
    super(scene, x, y);

    // Add the background image - use different image for each player
    const bgKey = playerId === 1 ? "player1-active-bg" : "player2-active-bg";
    this.backgroundImage = this.scene.add.image(0, 0, bgKey);
    this.backgroundImage.setOrigin(0, 0); // Anchor to top-left

    // Scale to fit active area width (362px) while maintaining aspect ratio
    const activeAreaWidth = 362; // 512 - 150
    const scaleX = activeAreaWidth / this.backgroundImage.width;
    this.backgroundImage.setScale(scaleX);

    // Make background interactive
    this.backgroundImage.setInteractive();

    this.add(this.backgroundImage);

    // Draw area rectangles to visualize zones
    this.drawAreas();

    // Setup mouse event listeners
    this.setupMouseEvents();

    scene.add.existing(this);
  }

  /**
   * Draw colored rectangles for all defined areas
   */
  private drawAreas(): void {
    // Select the appropriate areas based on player ID
    const areas = this.playerId === 1 ? AREAS_P1 : AREAS_P2;

    // Iterate through all areas and create rectangles
    Object.entries(areas).forEach(([name, area]) => {
      const rect = this.scene.add.rectangle(
        area.x,
        area.y,
        area.width,
        area.height,
        area.color,
        area.alpha
      );
      rect.setOrigin(0, 0); // Top-left anchor
      this.add(rect);
      this.areaRectangles.push(rect);

      console.log(`📦 Player ${this.playerId} Active Area "${name}" created:`, area);
    });
  }

  private setupMouseEvents(): void {
    // Click event - log single click position
    this.backgroundImage.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      const localPos = this.getLocalPosition(pointer);
      this.dragStartPos = localPos;
      console.log(`🖱️ CLICK at ActiveArea (Player ${this.playerId}):`, localPos);
    });

    // Drag end event - log drag start and end positions
    this.backgroundImage.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (this.dragStartPos) {
        const localPos = this.getLocalPosition(pointer);
        const deltaX = Math.abs(localPos.x - this.dragStartPos.x);
        const deltaY = Math.abs(localPos.y - this.dragStartPos.y);

        // Only log if it's an actual drag (moved more than 5 pixels)
        if (deltaX > 5 || deltaY > 5) {
          console.log(`🖱️ DRAG START:`, this.dragStartPos);
          console.log(`🖱️ DRAG END:`, localPos);
          console.log(`📏 DRAG RECT: x=${Math.min(this.dragStartPos.x, localPos.x)}, y=${Math.min(this.dragStartPos.y, localPos.y)}, width=${deltaX}, height=${deltaY}`);
        }

        this.dragStartPos = undefined;
      }
    });
  }

  /**
   * Convert world pointer position to local ActiveArea coordinates
   */
  private getLocalPosition(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    // Pointer position is in world space
    // Container position (this.x, this.y) is the offset
    const localX = pointer.x - this.x;
    const localY = pointer.y - this.y;

    return { x: Math.round(localX), y: Math.round(localY) };
  }
}
