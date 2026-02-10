import Phaser from "phaser";
import { BattleBoardNumberBox } from "./BattleBoardNumberBox";
import { UI_ZONES } from "./BattleBoardZones";
import { CardOwner } from "@game/types";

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
    // Player deck count (warning enabled)
    const meDeckBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.PLAYER_DECK_COUNT,
      CardOwner.Me,
      30,
      { enableWarning: true, warningThreshold: 10 },
    );
    meDeckBox.setDepth(102);
    container.add(meDeckBox);

    // Player trash count
    const meTrashBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.PLAYER_TRASH_COUNT,
      CardOwner.Me,
      0,
    );
    meTrashBox.setDepth(102);
    container.add(meTrashBox);

    this.me = {
      deck: meDeckBox,
      trash: meTrashBox,
    };

    // Opponent deck count (warning enabled)
    const opponentDeckBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.OPPONENT_DECK_COUNT,
      CardOwner.Opponent,
      30,
      { enableWarning: true, warningThreshold: 10 },
    );
    opponentDeckBox.setDepth(102);
    container.add(opponentDeckBox);

    // Opponent trash count
    const opponentTrashBox = new BattleBoardNumberBox(
      scene,
      UI_ZONES.OPPONENT_TRASH_COUNT,
      CardOwner.Opponent,
      0,
    );
    opponentTrashBox.setDepth(102);
    container.add(opponentTrashBox);

    this.opponent = {
      deck: opponentDeckBox,
      trash: opponentTrashBox,
    };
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
