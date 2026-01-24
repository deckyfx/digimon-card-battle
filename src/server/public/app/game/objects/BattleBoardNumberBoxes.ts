import Phaser from "phaser";
import { BattleBoardNumberBox } from "./BattleBoardNumberBox";
import { UI_ZONES } from "./BattleBoardZones";
import { FONTS } from "../loaders/fontAssets";

/**
 * BattleBoardNumberBoxes
 * Manages deck and trash count displays with hard-coded configurations
 * Provides clean API: numberBoxes.me.deck.updateValue(30)
 */
export class BattleBoardNumberBoxes {
  // Player number displays
  public me: {
    deck: BattleBoardNumberBox;
    trash: BattleBoardNumberBox;
  };

  // Opponent number displays
  public opponent: {
    deck: BattleBoardNumberBox;
    trash: BattleBoardNumberBox;
  };

  /**
   * Create all number boxes with hard-coded configurations
   * @param scene - Phaser scene
   * @param container - Container to add number boxes to
   */
  constructor(scene: Phaser.Scene, container: Phaser.GameObjects.Container) {
    // Player deck count (green, center-aligned, warning enabled)
    const playerDeckBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.PLAYER_DECK_COUNT,
      "player",
      30, // Initial value (full deck)
      {
        fontSize: "24px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
        enableWarning: true, // Enable low-count warnings
        warningThreshold: 10, // Yellow when <= 10, red at 0
      },
    );
    playerDeckBox.setDepth(102);
    container.add(playerDeckBox);

    // Player trash count (green, center-aligned, no warning)
    const playerTrashBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.PLAYER_TRASH_COUNT,
      "player",
      0, // Initial value (empty trash)
      {
        fontSize: "24px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
        enableWarning: false, // No warnings for trash count
      },
    );
    playerTrashBox.setDepth(102);
    container.add(playerTrashBox);

    this.me = {
      deck: playerDeckBox,
      trash: playerTrashBox,
    };

    // Opponent deck count (red, center-aligned, warning enabled)
    const opponentDeckBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.OPPONENT_DECK_COUNT,
      "opponent",
      30, // Initial value (full deck)
      {
        fontSize: "24px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
        enableWarning: true, // Enable low-count warnings
        warningThreshold: 10, // Yellow when <= 10, red at 0
      },
    );
    opponentDeckBox.setDepth(102);
    container.add(opponentDeckBox);

    // Opponent trash count (red, center-aligned, no warning)
    const opponentTrashBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.OPPONENT_TRASH_COUNT,
      "opponent",
      0, // Initial value (empty trash)
      {
        fontSize: "24px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
        enableWarning: false, // No warnings for trash count
      },
    );
    opponentTrashBox.setDepth(102);
    container.add(opponentTrashBox);

    this.opponent = {
      deck: opponentDeckBox,
      trash: opponentTrashBox,
    };

    console.log("✅ [BattleBoardNumberBoxes] All number boxes initialized");
  }

  /**
   * Destroy all number boxes
   */
  public destroy(): void {
    this.me.deck.destroy();
    this.me.trash.destroy();
    this.opponent.deck.destroy();
    this.opponent.trash.destroy();
  }
}
