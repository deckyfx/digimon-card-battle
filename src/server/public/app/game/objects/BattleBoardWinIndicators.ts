import Phaser from "phaser";
import { BattleBoardWinIndicator } from "./BattleBoardWinIndicator";
import { UI_ZONES } from "./BattleBoardZones";

/**
 * BattleBoardWinIndicators
 * Manages win indicators for both players (3 indicators each)
 * First to 2 wins wins the match (best of 3)
 */
export class BattleBoardWinIndicators {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;

  // Win indicators (3 per player)
  public playerIndicators: BattleBoardWinIndicator[] = [];
  public opponentIndicators: BattleBoardWinIndicator[] = [];

  /**
   * Create win indicators for both players
   * @param scene - Phaser scene
   * @param container - Container to add elements to
   */
  constructor(
    scene: Phaser.Scene,
    container: Phaser.GameObjects.Container,
  ) {
    this.scene = scene;
    this.container = container;

    this.createIndicators();

    console.log("✅ [BattleBoardWinIndicators] Win indicators initialized");
  }

  /**
   * Create all 6 win indicators (3 per player)
   */
  private createIndicators(): void {
    // Create player win indicators (3 indicators)
    for (let i = 1; i <= 3; i++) {
      const zoneKey = `PLAYER_WIN_INDICATOR_${i}` as keyof typeof UI_ZONES;
      const zone = UI_ZONES[zoneKey];

      const indicator = new BattleBoardWinIndicator(this.scene, zone);
      indicator.setDepth(100);
      this.container.add(indicator);

      this.playerIndicators.push(indicator);
    }

    // Create opponent win indicators (3 indicators)
    for (let i = 1; i <= 3; i++) {
      const zoneKey = `OPPONENT_WIN_INDICATOR_${i}` as keyof typeof UI_ZONES;
      const zone = UI_ZONES[zoneKey];

      const indicator = new BattleBoardWinIndicator(this.scene, zone);
      indicator.setDepth(100);
      this.container.add(indicator);

      this.opponentIndicators.push(indicator);
    }
  }

  /**
   * Update player win indicators based on win count
   * Fills the first N indicators, unfills the rest
   * @param winCount - Number of wins (0-3)
   */
  public updatePlayerWins(winCount: number): void {
    const count = Math.min(Math.max(winCount, 0), 3); // Clamp to 0-3
    this.playerIndicators.forEach((indicator, index) => {
      indicator.setFilled(index < count);
    });
  }

  /**
   * Update opponent win indicators based on win count
   * Fills the first N indicators, unfills the rest
   * @param winCount - Number of wins (0-3)
   */
  public updateOpponentWins(winCount: number): void {
    const count = Math.min(Math.max(winCount, 0), 3); // Clamp to 0-3
    this.opponentIndicators.forEach((indicator, index) => {
      indicator.setFilled(index < count);
    });
  }

  /**
   * Destroy all win indicators
   */
  public destroy(): void {
    this.playerIndicators.forEach((indicator) => indicator.destroy());
    this.opponentIndicators.forEach((indicator) => indicator.destroy());
  }
}
