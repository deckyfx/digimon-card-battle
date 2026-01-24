import Phaser from "phaser";
import { BattleBoardTextBox } from "./BattleBoardTextBox";
import { UI_ZONES } from "./BattleBoardZones";
import { FONTS } from "../loaders/fontAssets";

/**
 * BattleBoardTextBoxes
 * Manages all text displays on the battle board with hard-coded configurations
 * Provides clean API: textBoxes.me.name.setText("Player 1")
 */
export class BattleBoardTextBoxes {
  // Info areas (top and bottom bars)
  public infoTop: BattleBoardTextBox;
  public infoBottom: BattleBoardTextBox;

  // Player text displays
  public me: {
    name: BattleBoardTextBox;
    deckName: BattleBoardTextBox;
  };

  // Opponent text displays
  public opponent: {
    name: BattleBoardTextBox;
    deckName: BattleBoardTextBox;
  };

  /**
   * Create all text boxes with hard-coded configurations
   * @param scene - Phaser scene
   * @param container - Container to add text boxes to
   */
  constructor(scene: Phaser.Scene, container: Phaser.GameObjects.Container) {
    // Info areas (neutral, left-aligned, Audiowide heading font)
    // Top info area - slides in from top (player turn info)
    this.infoTop = new BattleBoardTextBox(
      scene,
      UI_ZONES.INFO_AREA_TOP,
      "neutral",
      "Battle Arena",
      {
        fontSize: "20px",
        fontFamily: FONTS.HEADING,
        align: "left",
        offsetX: 10,
        peekDirection: "top",
      },
    );
    this.infoTop.setDepth(102);
    container.add(this.infoTop);

    // Bottom info area - slides in from bottom (phase info)
    this.infoBottom = new BattleBoardTextBox(
      scene,
      UI_ZONES.INFO_AREA_BOTTOM,
      "neutral",
      "Press Ready to Start",
      {
        fontSize: "20px",
        fontFamily: FONTS.HEADING,
        align: "left",
        offsetX: 10,
        peekDirection: "bottom",
      },
    );
    this.infoBottom.setDepth(102);
    container.add(this.infoBottom);

    // Player info (green, center-aligned, Rajdhani numbers font)
    const playerNameText = new BattleBoardTextBox(
      scene,
      UI_ZONES.PLAYER_INFO_1,
      "player",
      "Player",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
      },
    );
    playerNameText.setDepth(102);
    container.add(playerNameText);

    const playerDeckNameText = new BattleBoardTextBox(
      scene,
      UI_ZONES.PLAYER_INFO_2,
      "player",
      "Deck: Starter Deck",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
      },
    );
    playerDeckNameText.setDepth(102);
    container.add(playerDeckNameText);

    this.me = {
      name: playerNameText,
      deckName: playerDeckNameText,
    };

    // Opponent info (red, center-aligned, Rajdhani numbers font)
    const opponentNameText = new BattleBoardTextBox(
      scene,
      UI_ZONES.OPPONENT_INFO_1,
      "opponent",
      "Opponent",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
      },
    );
    opponentNameText.setDepth(102);
    container.add(opponentNameText);

    const opponentDeckNameText = new BattleBoardTextBox(
      scene,
      UI_ZONES.OPPONENT_INFO_2,
      "opponent",
      "Deck: Unknown",
      {
        fontSize: "28px",
        fontFamily: FONTS.NUMBERS,
        align: "center",
      },
    );
    opponentDeckNameText.setDepth(102);
    container.add(opponentDeckNameText);

    this.opponent = {
      name: opponentNameText,
      deckName: opponentDeckNameText,
    };

    console.log("✅ [BattleBoardTextBoxes] All text boxes initialized");
  }

  /**
   * Destroy all text boxes
   */
  public destroy(): void {
    this.infoTop.destroy();
    this.infoBottom.destroy();
    this.me.name.destroy();
    this.me.deckName.destroy();
    this.opponent.name.destroy();
    this.opponent.deckName.destroy();
  }
}
