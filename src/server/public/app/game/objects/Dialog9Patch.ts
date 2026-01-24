import Phaser from "phaser";
import { FONTS } from "../loaders/fontAssets";

/**
 * Text configuration for dialog
 */
export interface DialogTextConfig {
  fontSize?: string;
  fontFamily?: string;
  color?: string;
  align?: string;
  lineSpacing?: number;
}

/**
 * Dialog option button
 */
export interface DialogOption {
  text: string;
  callback: () => void;
}

/**
 * Complete dialog configuration
 */
export interface DialogConfig {
  x: number;
  y: number;
  textLines: string[];
  options?: DialogOption[];
  textConfig?: DialogTextConfig;
  padding?: number;
  dismissOnClick?: boolean; // Default: true - Allow click to dismiss for dialogs without options
  autoDismiss?: number; // Default: 3000ms - Auto-dismiss timer in milliseconds (0 = disabled)
}

/**
 * Result from a dialog interaction
 * - number: index of selected option (0-based)
 * - null: dialog dismissed without selecting option (click to dismiss)
 */
export type DialogResult = number | null;

/**
 * Function that returns a dialog configuration based on previous result
 */
export type ChainedDialogFunction = (
  prevResult: DialogResult
) => Promise<DialogConfig>;

/**
 * Dialog9Patch - Scalable dialog box using 9-patch technique
 *
 * Features:
 * - Auto-sizing based on text content
 * - Optional buttons (up to 3)
 * - Grow-in/shrink-out animations
 * - Click to dismiss (no options) or click option to dismiss
 */
export class Dialog9Patch extends Phaser.GameObjects.Container {
  // Corner patches (fixed size, never scaled)
  private topLeft!: Phaser.GameObjects.Image;
  private topRight!: Phaser.GameObjects.Image;
  private bottomLeft!: Phaser.GameObjects.Image;
  private bottomRight!: Phaser.GameObjects.Image;

  // Edge patches (scaled in one direction)
  private topEdge!: Phaser.GameObjects.Image;
  private bottomEdge!: Phaser.GameObjects.Image;
  private leftEdge!: Phaser.GameObjects.Image;
  private rightEdge!: Phaser.GameObjects.Image;

  // Center patch (scaled in both directions)
  private center!: Phaser.GameObjects.Image;

  // Current dimensions
  private dialogWidth: number;
  private dialogHeight: number;

  // Patch dimensions (scaled down from 239px source images to 50px max)
  private readonly PATCH_SIZE = 50;

  // Text rendering
  private textLines: Phaser.GameObjects.Text[] = [];
  private readonly DEFAULT_PADDING = 30;
  private readonly DEFAULT_LINE_SPACING = 10;

  // Option buttons
  private optionButtons: Phaser.GameObjects.Container[] = [];
  private options: DialogOption[] = [];
  private readonly OPTION_BUTTON_HEIGHT = 40;
  private readonly OPTION_BUTTON_SPACING = 15;
  private readonly OPTION_BUTTON_PADDING = 20;
  private readonly TEXT_TO_BUTTON_SPACING = 30; // Space between text and buttons

  // Animation and interaction
  private isAnimating: boolean = false;
  private onDismissCallback?: () => void;
  private dismissOnClick: boolean = true;
  private autoDismiss: number = 3000; // 3 seconds default
  private autoDismissTimer?: Phaser.Time.TimerEvent;

  /**
   * Create a 9-patch dialog box
   * @param scene - Phaser scene
   * @param x - X position (center)
   * @param y - Y position (center)
   * @param textLines - Array of text strings to display
   * @param options - Optional button options (up to 3)
   * @param textConfig - Text styling configuration
   * @param padding - Internal padding
   * @param onDismiss - Callback when dialog is dismissed
   * @param dismissOnClick - Allow click to dismiss (default: true, only for dialogs without options)
   * @param autoDismiss - Auto-dismiss timer in milliseconds (default: 3000, 0 = disabled, only for dialogs without options)
   */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    textLines: string[],
    options?: DialogOption[],
    textConfig?: DialogTextConfig,
    padding?: number,
    onDismiss?: () => void,
    dismissOnClick: boolean = true,
    autoDismiss: number = 3000
  ) {
    super(scene, x, y);

    const usePadding = padding ?? this.DEFAULT_PADDING;
    this.options = options ?? [];
    this.onDismissCallback = onDismiss;
    this.dismissOnClick = dismissOnClick;
    this.autoDismiss = autoDismiss;

    // Limit to 3 options max
    if (this.options.length > 3) {
      console.warn("[Dialog9Patch] Maximum 3 options allowed, truncating");
      this.options = this.options.slice(0, 3);
    }

    // Calculate dimensions
    const dimensions = this.calculateDimensions(
      textLines,
      this.options.length > 0,
      textConfig,
      usePadding
    );
    this.dialogWidth = dimensions.width;
    this.dialogHeight = dimensions.height;

    this.createPatches();
    this.updateLayout();
    this.createTextLines(textLines, textConfig, usePadding);

    if (this.options.length > 0) {
      this.createOptionButtons(textConfig, usePadding);
    } else {
      this.setupClickToDismiss();
    }

    scene.add.existing(this);

    // Start hidden for animation
    this.setScale(0);
    this.setAlpha(0);
  }

  /**
   * Show dialog with grow-in animation
   */
  public show(duration: number = 300): void {
    if (this.isAnimating) return;

    this.isAnimating = true;
    this.scene.tweens.add({
      targets: this,
      scale: 1,
      alpha: 1,
      duration: duration,
      ease: "Back.easeOut",
      onComplete: () => {
        this.isAnimating = false;
      },
    });
  }

  /**
   * Dismiss dialog with shrink-out animation
   */
  public dismiss(duration: number = 200): void {
    if (this.isAnimating) return;

    // Clear auto-dismiss timer if it exists
    if (this.autoDismissTimer) {
      this.autoDismissTimer.remove();
      this.autoDismissTimer = undefined;
    }

    this.isAnimating = true;
    this.scene.tweens.add({
      targets: this,
      scale: 0,
      alpha: 0,
      duration: duration,
      ease: "Back.easeIn",
      onComplete: () => {
        this.isAnimating = false;
        if (this.onDismissCallback) {
          this.onDismissCallback();
        }
        this.destroy();
      },
    });
  }

  /**
   * Setup click-to-dismiss and auto-dismiss for dialogs without options
   */
  private setupClickToDismiss(): void {
    // Setup click-to-dismiss if enabled
    if (this.dismissOnClick) {
      this.setInteractive(
        new Phaser.Geom.Rectangle(
          -this.dialogWidth / 2,
          -this.dialogHeight / 2,
          this.dialogWidth,
          this.dialogHeight
        ),
        Phaser.Geom.Rectangle.Contains
      );

      this.on("pointerdown", () => {
        this.dismiss();
      });
    }

    // Setup auto-dismiss timer if enabled (> 0)
    if (this.autoDismiss > 0) {
      this.autoDismissTimer = this.scene.time.delayedCall(
        this.autoDismiss,
        () => {
          this.dismiss();
        }
      );
    }
  }

  /**
   * Create all 9 patch images
   */
  private createPatches(): void {
    // Corners
    this.topLeft = this.scene.add.image(0, 0, "dialog-0-0");
    this.topLeft.setOrigin(0, 0);
    this.topLeft.setDisplaySize(this.PATCH_SIZE, this.PATCH_SIZE);

    this.topRight = this.scene.add.image(0, 0, "dialog-2-0");
    this.topRight.setOrigin(1, 0);
    this.topRight.setDisplaySize(this.PATCH_SIZE, this.PATCH_SIZE);

    this.bottomLeft = this.scene.add.image(0, 0, "dialog-0-2");
    this.bottomLeft.setOrigin(0, 1);
    this.bottomLeft.setDisplaySize(this.PATCH_SIZE, this.PATCH_SIZE);

    this.bottomRight = this.scene.add.image(0, 0, "dialog-2-2");
    this.bottomRight.setOrigin(1, 1);
    this.bottomRight.setDisplaySize(this.PATCH_SIZE, this.PATCH_SIZE);

    // Edges
    this.topEdge = this.scene.add.image(0, 0, "dialog-1-0");
    this.topEdge.setOrigin(0, 0);

    this.bottomEdge = this.scene.add.image(0, 0, "dialog-1-2");
    this.bottomEdge.setOrigin(0, 1);

    this.leftEdge = this.scene.add.image(0, 0, "dialog-0-1");
    this.leftEdge.setOrigin(0, 0);

    this.rightEdge = this.scene.add.image(0, 0, "dialog-2-1");
    this.rightEdge.setOrigin(1, 0);

    // Center
    this.center = this.scene.add.image(0, 0, "dialog-1-1");
    this.center.setOrigin(0, 0);

    this.add([
      this.center,
      this.topEdge,
      this.bottomEdge,
      this.leftEdge,
      this.rightEdge,
      this.topLeft,
      this.topRight,
      this.bottomLeft,
      this.bottomRight,
    ]);
  }

  /**
   * Update layout
   */
  private updateLayout(): void {
    const halfWidth = this.dialogWidth / 2;
    const halfHeight = this.dialogHeight / 2;
    const innerWidth = this.dialogWidth - this.PATCH_SIZE * 2;
    const innerHeight = this.dialogHeight - this.PATCH_SIZE * 2;

    this.topLeft.setPosition(-halfWidth, -halfHeight);
    this.topRight.setPosition(halfWidth, -halfHeight);
    this.bottomLeft.setPosition(-halfWidth, halfHeight);
    this.bottomRight.setPosition(halfWidth, halfHeight);

    this.topEdge.setPosition(-halfWidth + this.PATCH_SIZE, -halfHeight);
    this.topEdge.setDisplaySize(innerWidth, this.PATCH_SIZE);

    this.bottomEdge.setPosition(-halfWidth + this.PATCH_SIZE, halfHeight);
    this.bottomEdge.setDisplaySize(innerWidth, this.PATCH_SIZE);

    this.leftEdge.setPosition(-halfWidth, -halfHeight + this.PATCH_SIZE);
    this.leftEdge.setDisplaySize(this.PATCH_SIZE, innerHeight);

    this.rightEdge.setPosition(halfWidth, -halfHeight + this.PATCH_SIZE);
    this.rightEdge.setDisplaySize(this.PATCH_SIZE, innerHeight);

    this.center.setPosition(-halfWidth + this.PATCH_SIZE, -halfHeight + this.PATCH_SIZE);
    this.center.setDisplaySize(innerWidth, innerHeight);
  }

  /**
   * Calculate dimensions
   */
  private calculateDimensions(
    lines: string[],
    hasOptions: boolean,
    config?: DialogTextConfig,
    padding: number = this.DEFAULT_PADDING
  ): { width: number; height: number } {
    const fontSize = config?.fontSize ?? "20px";
    const fontFamily = config?.fontFamily ?? FONTS.UI;
    const lineSpacing = config?.lineSpacing ?? this.DEFAULT_LINE_SPACING;

    let maxWidth = 0;
    let totalHeight = 0;

    lines.forEach((line, index) => {
      const tempText = this.scene.add.text(0, 0, line, { fontSize, fontFamily });
      maxWidth = Math.max(maxWidth, tempText.width);
      totalHeight += tempText.height;
      if (index < lines.length - 1) {
        totalHeight += lineSpacing;
      }
      tempText.destroy();
    });

    // Add button area if options exist
    if (hasOptions) {
      totalHeight += this.TEXT_TO_BUTTON_SPACING + this.OPTION_BUTTON_HEIGHT;

      // Calculate button widths
      const buttonWidths = this.options.map(opt => {
        const tempText = this.scene.add.text(0, 0, opt.text, { fontSize, fontFamily });
        const width = tempText.width + this.OPTION_BUTTON_PADDING * 2;
        tempText.destroy();
        return width;
      });

      const totalButtonWidth = buttonWidths.reduce((sum, w) => sum + w, 0) +
                               this.OPTION_BUTTON_SPACING * (this.options.length - 1);
      maxWidth = Math.max(maxWidth, totalButtonWidth);
    }

    const width = maxWidth + padding * 2 + this.PATCH_SIZE * 2;
    const height = totalHeight + padding * 2 + this.PATCH_SIZE * 2;

    return { width, height };
  }

  /**
   * Create text lines
   */
  private createTextLines(
    lines: string[],
    config?: DialogTextConfig,
    padding: number = this.DEFAULT_PADDING
  ): void {
    const fontSize = config?.fontSize ?? "20px";
    const fontFamily = config?.fontFamily ?? FONTS.UI;
    const color = config?.color ?? "#ffffff";
    const lineSpacing = config?.lineSpacing ?? this.DEFAULT_LINE_SPACING;

    const contentHeight = this.dialogHeight - this.PATCH_SIZE * 2 - padding * 2;
    let currentY = -contentHeight / 2;

    lines.forEach((line) => {
      const text = this.scene.add.text(0, currentY, line, {
        fontSize,
        fontFamily,
        color,
      });
      text.setOrigin(0.5, 0);
      this.add(text);
      this.textLines.push(text);
      currentY += text.height + lineSpacing;
    });
  }

  /**
   * Create option buttons
   */
  private createOptionButtons(
    config?: DialogTextConfig,
    padding: number = this.DEFAULT_PADDING
  ): void {
    const fontSize = config?.fontSize ?? "20px";
    const fontFamily = config?.fontFamily ?? FONTS.UI;

    // Calculate button positions
    const buttonWidths = this.options.map(opt => {
      const tempText = this.scene.add.text(0, 0, opt.text, { fontSize, fontFamily });
      const width = tempText.width + this.OPTION_BUTTON_PADDING * 2;
      tempText.destroy();
      return width;
    });

    const totalButtonWidth = buttonWidths.reduce((sum, w) => sum + w, 0) +
                             this.OPTION_BUTTON_SPACING * (this.options.length - 1);

    const contentHeight = this.dialogHeight - this.PATCH_SIZE * 2 - padding * 2;
    // Position buttons at bottom of content area
    const buttonY = contentHeight / 2 - this.OPTION_BUTTON_HEIGHT;

    let currentX = -totalButtonWidth / 2;

    this.options.forEach((option, index) => {
      const buttonWidth = buttonWidths[index] ?? 100;
      const buttonContainer = this.scene.add.container(0, 0);

      // Button background
      const buttonBg = this.scene.add.rectangle(
        currentX + buttonWidth / 2,
        buttonY,
        buttonWidth,
        this.OPTION_BUTTON_HEIGHT,
        0x4444ff,
        0.8
      );
      buttonBg.setStrokeStyle(2, 0xffffff, 1);

      // Button text
      const buttonText = this.scene.add.text(
        currentX + buttonWidth / 2,
        buttonY,
        option.text,
        {
          fontSize,
          fontFamily,
          color: "#ffffff",
        }
      );
      buttonText.setOrigin(0.5);

      buttonContainer.add([buttonBg, buttonText]);
      this.add(buttonContainer);
      this.optionButtons.push(buttonContainer);

      // Make button interactive
      buttonBg.setInteractive({ useHandCursor: true });

      buttonBg.on("pointerover", () => {
        buttonBg.setFillStyle(0x6666ff, 1);
      });

      buttonBg.on("pointerout", () => {
        buttonBg.setFillStyle(0x4444ff, 0.8);
      });

      buttonBg.on("pointerdown", () => {
        console.log(`🔥 Dialog button clicked: ${option.text}`);
        console.log(`🔥 Callback type:`, typeof option.callback);
        console.log(`🔥 Calling callback...`);
        option.callback();
        console.log(`🔥 Callback completed, dismissing dialog...`);
        this.dismiss();
      });

      currentX += buttonWidth + this.OPTION_BUTTON_SPACING;
    });
  }

  /**
   * Get current dialog width
   */
  public getWidth(): number {
    return this.dialogWidth;
  }

  /**
   * Get current dialog height
   */
  public getHeight(): number {
    return this.dialogHeight;
  }
}

/**
 * ChainedDialog - Sequential dialog system without callback hell (Singleton Factory)
 *
 * Allows creating a sequence of dialogs where each dialog can use
 * the result from the previous dialog to determine its content/options.
 *
 * Example usage:
 * ```typescript
 * const finalResult = await ChainedDialog.show(scene, [
 *   async (prev) => ({
 *     x: 400, y: 300,
 *     textLines: ["Choose your starter:"],
 *     options: [
 *       { text: "Fire", callback: () => {} },
 *       { text: "Water", callback: () => {} },
 *       { text: "Grass", callback: () => {} }
 *     ]
 *   }),
 *   async (prev) => ({
 *     x: 400, y: 300,
 *     textLines: [
 *       prev === 0 ? "You chose Fire!" :
 *       prev === 1 ? "You chose Water!" :
 *       "You chose Grass!"
 *     ]
 *   })
 * ]);
 *
 * console.log("Final result:", finalResult); // 0, 1, 2, or null
 * ```
 */
export class ChainedDialog {
  /**
   * Private constructor to prevent direct instantiation
   */
  private constructor() {}

  /**
   * Show a chained dialog sequence (Singleton Factory Method)
   * @param scene - Phaser scene
   * @param dialogFunctions - Array of functions that return dialog configs
   * @returns Promise that resolves with the final dialog result
   */
  public static async show(
    scene: Phaser.Scene,
    dialogFunctions: ChainedDialogFunction[]
  ): Promise<DialogResult> {
    let prevResult: DialogResult = null;

    for (const dialogFn of dialogFunctions) {
      const config = await dialogFn(prevResult);
      prevResult = await ChainedDialog.showSingleDialog(scene, config);
    }

    return prevResult;
  }

  /**
   * Show a single dialog and wait for user interaction (internal helper)
   * @param scene - Phaser scene
   * @param config - Dialog configuration
   * @returns Promise that resolves with the dialog result
   */
  private static showSingleDialog(
    scene: Phaser.Scene,
    config: DialogConfig
  ): Promise<DialogResult> {
    return new Promise((resolve) => {
      // Create modified options that resolve the promise with the option index
      const modifiedOptions = config.options?.map((opt, index) => ({
        text: opt.text,
        callback: () => {
          // Call original callback
          opt.callback();
          // Resolve with the option index
          resolve(index);
        },
      }));

      // Create the dialog
      const dialog = new Dialog9Patch(
        scene,
        config.x,
        config.y,
        config.textLines,
        modifiedOptions,
        config.textConfig,
        config.padding,
        () => {
          // onDismiss callback - only called for click-to-dismiss dialogs
          if (!config.options || config.options.length === 0) {
            resolve(null);
          }
        },
        config.dismissOnClick ?? true, // Default: true
        config.autoDismiss ?? 3000 // Default: 3000ms (3 seconds)
      );

      // Show the dialog with animation
      dialog.show();
    });
  }
}
