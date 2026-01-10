import Phaser from "phaser";

/**
 * Area definitions for PlayerArea layout
 */
const AREAS = {
  playerName: {
    x: 5,
    y: 202,
    width: 516,
    height: 42,
    color: 0xff0000,
    alpha: 0.5,
  },
  deckName: {
    x: 539,
    y: 202,
    width: 475,
    height: 42,
    color: 0x00ff00,
    alpha: 0.5,
  },
  trashCount: {
    x: 5,
    y: 23,
    width: 60,
    height: 45,
    color: 0x0000ff,
    alpha: 0.5,
  },
  deckCount: {
    x: 5,
    y: 120,
    width: 60,
    height: 44,
    color: 0xffff00,
    alpha: 0.5,
  },
  trashPile: {
    x: 80,
    y: 11,
    width: 98,
    height: 72,
    color: 0xff00ff,
    alpha: 0.5,
  },
  deckPile: {
    x: 82,
    y: 109,
    width: 96,
    height: 71,
    color: 0x00ffff,
    alpha: 0.5,
  },
  hand1: {
    x: 200,
    y: 12,
    width: 150,
    height: 180,
    color: 0xff8800,
    alpha: 0.5,
  },
  hand2: {
    x: 368, // 200 + 150 + 18 (gap)
    y: 12,
    width: 150,
    height: 180,
    color: 0x88ff00,
    alpha: 0.5,
  },
  hand3: {
    x: 540, // 368 + 150 + 18 (gap)
    y: 12,
    width: 150,
    height: 180,
    color: 0x0088ff,
    alpha: 0.5,
  },
  hand4: {
    x: 712, // 536 + 150 + 18 (gap)
    y: 12,
    width: 150,
    height: 180,
    color: 0xff0088,
    alpha: 0.5,
  },
  winIndicator1: {
    x: 895,
    y: 18,
    width: 115,
    height: 42,
    color: 0x8800ff,
    alpha: 0.5,
  },
  winIndicator2: {
    x: 895,
    y: 76,
    width: 115,
    height: 42,
    color: 0xff8800,
    alpha: 0.5,
  },
  winIndicator3: {
    x: 895,
    y: 138,
    width: 115,
    height: 42,
    color: 0x00ff88,
    alpha: 0.5,
  },
  // Add more areas here as you identify them
} as const;

/**
 * Area definitions for Player 2 (opponent) layout
 */
const AREAS_P2 = {
  playerName: {
    x: 5,
    y: 7,
    width: 516,
    height: 41,
    color: 0xff0000,
    alpha: 0.5,
  },
  deckName: {
    x: 539,
    y: 6,
    width: 474,
    height: 39,
    color: 0x00ff00,
    alpha: 0.5,
  },
  winIndicator1: {
    x: 9,
    y: 70,
    width: 115,
    height: 42,
    color: 0x8800ff,
    alpha: 0.5,
  },
  winIndicator2: {
    x: 9,
    y: 130,
    width: 115,
    height: 42,
    color: 0xff8800,
    alpha: 0.5,
  },
  winIndicator3: {
    x: 9,
    y: 190, // 130 + 42 + 18 (gap)
    width: 115,
    height: 42,
    color: 0x00ff88,
    alpha: 0.5,
  },
  hand1: {
    x: 155,
    y: 63,
    width: 150,
    height: 180,
    color: 0xff8800,
    alpha: 0.5,
  },
  hand2: {
    x: 327, // 155 + 150 + 18 (gap)
    y: 63,
    width: 150,
    height: 180,
    color: 0x88ff00,
    alpha: 0.5,
  },
  hand3: {
    x: 500, // 323 + 150 + 18 (gap)
    y: 63,
    width: 150,
    height: 180,
    color: 0x0088ff,
    alpha: 0.5,
  },
  hand4: {
    x: 672, // 491 + 150 + 18 (gap)
    y: 63,
    width: 150,
    height: 180,
    color: 0xff0088,
    alpha: 0.5,
  },
  trashPile: {
    x: 840,
    y: 72,
    width: 96,
    height: 71,
    color: 0xff00ff,
    alpha: 0.5,
  },
  deckPile: {
    x: 842,
    y: 165,
    width: 96,
    height: 70,
    color: 0x00ffff,
    alpha: 0.5,
  },
  trashCount: {
    x: 950,
    y: 81,
    width: 59,
    height: 44,
    color: 0x0000ff,
    alpha: 0.5,
  },
  deckCount: {
    x: 950,
    y: 177,
    width: 59,
    height: 42,
    color: 0xffff00,
    alpha: 0.5,
  },
  // Add more areas here as you identify them
} as const;

/**
 * PlayerArea - Player area that displays background image
 */
export class PlayerArea extends Phaser.GameObjects.Container {
  private backgroundImage!: Phaser.GameObjects.Image;
  private dragStartPos?: { x: number; y: number };
  private areaRectangles: Phaser.GameObjects.Rectangle[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    public playerId: number,
    public isBottom: boolean = true
  ) {
    super(scene, x, y);

    // Add the background image - use different image for each player
    const bgKey = playerId === 1 ? "player1-area-bg" : "player2-area-bg";
    this.backgroundImage = this.scene.add.image(0, 0, bgKey);
    this.backgroundImage.setOrigin(0, 0); // Anchor to top-left

    // Scale to fit board width (1024px) while maintaining aspect ratio
    const boardWidth = 1024;
    const scaleX = boardWidth / this.backgroundImage.width;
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
    const areas = this.playerId === 1 ? AREAS : AREAS_P2;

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

      console.log(`📦 Player ${this.playerId} Area "${name}" created:`, area);
    });
  }

  private setupMouseEvents(): void {
    // Click event - log single click position
    this.backgroundImage.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      const localPos = this.getLocalPosition(pointer);
      this.dragStartPos = localPos;
      console.log(`🖱️ CLICK at PlayerArea (${this.playerId}):`, localPos);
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

    // Mouse move event - log current position (optional, can be noisy)
    // Uncomment if you want to see coordinates while hovering
    // this.backgroundImage.on("pointermove", (pointer: Phaser.Input.Pointer) => {
    //   const localPos = this.getLocalPosition(pointer);
    //   console.log(`🖱️ HOVER at PlayerArea (${this.playerId}):`, localPos);
    // });
  }

  /**
   * Convert world pointer position to local PlayerArea coordinates
   */
  private getLocalPosition(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    // Pointer position is in world space
    // Container position (this.x, this.y) is the offset
    const localX = pointer.x - this.x;
    const localY = pointer.y - this.y;

    return { x: Math.round(localX), y: Math.round(localY) };
  }
}