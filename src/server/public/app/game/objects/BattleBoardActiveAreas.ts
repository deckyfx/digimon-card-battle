import Phaser from "phaser";
import { BattleBoardActiveArea } from "./BattleBoardActiveArea";
import { CardOwner } from "@game/types";

/**
 * BattleBoardActiveAreas
 * Manages both player and opponent active areas with clean API
 * Provides: activeAreas.me.dpTotal.updateValue(5)
 */
export class BattleBoardActiveAreas {
  public me: BattleBoardActiveArea;
  public opponent: BattleBoardActiveArea;

  /**
   * Create both active areas
   * @param scene - Phaser scene
   * @param container - Container to add elements to
   */
  constructor(
    scene: Phaser.Scene,
    container: Phaser.GameObjects.Container,
  ) {
    this.me = new BattleBoardActiveArea(scene, container, CardOwner.Me);
    this.opponent = new BattleBoardActiveArea(scene, container, CardOwner.Opponent);
  }

  /**
   * Destroy both active areas
   */
  public destroy(): void {
    this.me.destroy();
    this.opponent.destroy();
  }
}
