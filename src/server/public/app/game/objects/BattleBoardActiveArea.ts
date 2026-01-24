import Phaser from "phaser";
import { BattleBoardTextBox } from "./BattleBoardTextBox";
import { BattleBoardNumberBox } from "./BattleBoardNumberBox";
import { BattleBoardDPIndicator } from "./BattleBoardDPIndicator";
import { UI_ZONES } from "./BattleBoardZones";
import { ACTIVE_STACK_OFFSET, SLIDE_DISTANCE } from "./BattleBoardConfig";
import { FONTS } from "../loaders/fontAssets";
import type { CardOwner } from "./BattleBoardTypes";

/**
 * Zone coordinate interface
 */
export interface ZoneCoordinate {
  x: number;
  y: number;
}

/**
 * BattleBoardActiveArea
 * Manages the active area UI elements and zone coordinates for one player
 *
 * Manages (owns and animates):
 * - DP total, digimon name, X effect, attack values, DP indicators
 *
 * Provides coordinates for (BattleBoard renders cards):
 * - Active card zone, support slot zone, DP pile zone
 *
 * Animation: Slides when support visibility changes
 */
export class BattleBoardActiveArea {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private owner: CardOwner;
  private supportVisible: boolean = false;

  // Text and number displays
  public dpTotal!: BattleBoardNumberBox;
  public digimonName!: BattleBoardTextBox;
  public xEffect!: BattleBoardTextBox;
  public attackC!: BattleBoardNumberBox;
  public attackT!: BattleBoardNumberBox;
  public attackX!: BattleBoardNumberBox;

  // DP indicators (8 indicators)
  public dpIndicators: BattleBoardDPIndicator[] = [];

  /**
   * Create active area manager
   * @param scene - Phaser scene
   * @param container - Container to add elements to
   * @param owner - "player" or "opponent"
   */
  constructor(
    scene: Phaser.Scene,
    container: Phaser.GameObjects.Container,
    owner: CardOwner,
  ) {
    this.scene = scene;
    this.container = container;
    this.owner = owner;

    this.createUIElements();
    this.createDPIndicators();

    console.log(`✅ [BattleBoardActiveArea] ${owner} active area initialized`);
  }

  /**
   * Create all UI text/number elements
   */
  private createUIElements(): void {
    const isPlayer = this.owner === "player";
    const dpCountZone = isPlayer
      ? UI_ZONES.PLAYER_ACTIVE_DP_COUNT
      : UI_ZONES.OPPONENT_ACTIVE_DP_COUNT;
    const nameZone = isPlayer
      ? UI_ZONES.PLAYER_ACTIVE_DIGIMON_NAME
      : UI_ZONES.OPPONENT_ACTIVE_DIGIMON_NAME;
    const xEffectZone = isPlayer
      ? UI_ZONES.PLAYER_ACTIVE_X_EFFECT
      : UI_ZONES.OPPONENT_ACTIVE_X_EFFECT;
    const attackCZone = isPlayer
      ? UI_ZONES.PLAYER_ACTIVE_ATTACK_C
      : UI_ZONES.OPPONENT_ACTIVE_ATTACK_C;
    const attackTZone = isPlayer
      ? UI_ZONES.PLAYER_ACTIVE_ATTACK_T
      : UI_ZONES.OPPONENT_ACTIVE_ATTACK_T;
    const attackXZone = isPlayer
      ? UI_ZONES.PLAYER_ACTIVE_ATTACK_X
      : UI_ZONES.OPPONENT_ACTIVE_ATTACK_X;

    // DP Total (center-aligned number)
    this.dpTotal = new BattleBoardNumberBox(
      this.scene,
      dpCountZone,
      this.owner,
      0,
      { fontSize: "28px" },
    );
    this.dpTotal.setDepth(102);
    this.container.add(this.dpTotal);

    // Digimon Name (center-aligned text, neutral, heading font)
    this.digimonName = new BattleBoardTextBox(
      this.scene,
      nameZone,
      this.owner,
      "",
      {
        fontSize: "18px",
        fontFamily: FONTS.HEADING, // Use heading font (Audiowide)
        align: "left",
      },
    );
    this.digimonName.setDepth(102);
    this.container.add(this.digimonName);

    // X Effect (center-aligned text)
    this.xEffect = new BattleBoardTextBox(
      this.scene,
      xEffectZone,
      this.owner,
      "",
      {
        fontSize: "16px",
        fontFamily: FONTS.UI,
        align: "left",
      },
    );
    this.xEffect.setDepth(102);
    this.container.add(this.xEffect);

    // Attack C (left-aligned number)
    this.attackC = new BattleBoardNumberBox(
      this.scene,
      attackCZone,
      this.owner,
      0,
      { align: "left" },
    );
    this.attackC.setDepth(102);
    this.container.add(this.attackC);

    // Attack T (left-aligned number)
    this.attackT = new BattleBoardNumberBox(
      this.scene,
      attackTZone,
      this.owner,
      0,
      { align: "left" },
    );
    this.attackT.setDepth(102);
    this.container.add(this.attackT);

    // Attack X (left-aligned number)
    this.attackX = new BattleBoardNumberBox(
      this.scene,
      attackXZone,
      this.owner,
      0,
      { align: "left" },
    );
    this.attackX.setDepth(102);
    this.container.add(this.attackX);
  }

  /**
   * Create DP indicators (8 indicators)
   */
  private createDPIndicators(): void {
    const isPlayer = this.owner === "player";

    for (let i = 1; i <= 8; i++) {
      const zoneKey = isPlayer
        ? (`PLAYER_ACTIVE_DP_INDICATOR_${i}` as keyof typeof UI_ZONES)
        : (`OPPONENT_ACTIVE_DP_INDICATOR_${i}` as keyof typeof UI_ZONES);
      const zone = UI_ZONES[zoneKey];

      const indicator = new BattleBoardDPIndicator(this.scene, zone);
      indicator.setDepth(100);
      this.container.add(indicator);

      this.dpIndicators.push(indicator);
    }
  }

  /**
   * Get active digimon card zone coordinate (adjusted for support visibility)
   */
  public getActiveCardZone(stack_count: number): ZoneCoordinate {
    const zone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_DIGIMON_CARD
        : UI_ZONES.OPPONENT_ACTIVE_DIGIMON_CARD;

    const support_offset = this.getSlideOffset();
    const stack_offset =
      this.owner === "player"
        ? (3 - stack_count) * ACTIVE_STACK_OFFSET * -1
        : stack_count * ACTIVE_STACK_OFFSET * -1;
    return {
      x: zone.x + zone.width / 2 + support_offset + stack_offset,
      y: zone.y + zone.height / 2, // Vertical center
    };
  }

  /**
   * Get support slot zone coordinate (adjusted for support visibility)
   */
  public getSupportSlotZone(): ZoneCoordinate {
    const zone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_SUPPORT_SLOT
        : UI_ZONES.OPPONENT_SUPPORT_SLOT;

    const offset = this.getSlideOffset();
    return {
      x: zone.x + zone.width / 2 + offset,
      y: zone.y + zone.height / 2, // Vertical center
    };
  }

  /**
   * Get DP pile zone coordinate (adjusted for support visibility)
   */
  public getDPPileZone(): ZoneCoordinate {
    const zone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_DP_PILE
        : UI_ZONES.OPPONENT_ACTIVE_DP_PILE;

    const offset = this.getSlideOffset();
    return {
      x: zone.x + zone.width / 2 + offset,
      y: zone.y + zone.height / 2, // Vertical center
    };
  }

  /**
   * Calculate slide offset based on support visibility
   * Player slides left (-), opponent slides right (+)
   */
  private getSlideOffset(): number {
    if (!this.supportVisible) {
      return 0;
    }
    return this.owner === "player" ? -SLIDE_DISTANCE : SLIDE_DISTANCE;
  }

  /**
   * Set support visibility with animation
   * Animates all UI elements and updates zone coordinates
   * @param visible - Whether support should be visible
   * @param duration - Animation duration in ms (default: 400)
   */
  public setSupportVisible(visible: boolean, duration: number = 400): void {
    if (this.supportVisible === visible) {
      return;
    }

    this.supportVisible = visible;
    const offset = this.getSlideOffset();

    // Animate DP total (center-aligned)
    const dpCountZone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_DP_COUNT
        : UI_ZONES.OPPONENT_ACTIVE_DP_COUNT;
    this.scene.tweens.add({
      targets: this.dpTotal,
      x: dpCountZone.x + dpCountZone.width / 2 + offset,
      y: dpCountZone.y + dpCountZone.height / 2,
      duration: duration,
      ease: "Power2",
    });

    // Animate digimon name (center-aligned)
    const nameZone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_DIGIMON_NAME
        : UI_ZONES.OPPONENT_ACTIVE_DIGIMON_NAME;
    this.scene.tweens.add({
      targets: this.digimonName,
      x: nameZone.x + nameZone.width / 2 + offset,
      y: nameZone.y + nameZone.height / 2,
      duration: duration,
      ease: "Power2",
    });

    // Animate X effect (center-aligned)
    const xEffectZone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_X_EFFECT
        : UI_ZONES.OPPONENT_ACTIVE_X_EFFECT;
    this.scene.tweens.add({
      targets: this.xEffect,
      x: xEffectZone.x + xEffectZone.width / 2 + offset,
      y: xEffectZone.y + xEffectZone.height / 2,
      duration: duration,
      ease: "Power2",
    });

    // Animate attack C (left-aligned)
    const attackCZone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_ATTACK_C
        : UI_ZONES.OPPONENT_ACTIVE_ATTACK_C;
    this.scene.tweens.add({
      targets: this.attackC,
      x: attackCZone.x + offset,
      y: attackCZone.y + attackCZone.height / 2,
      duration: duration,
      ease: "Power2",
    });

    // Animate attack T (left-aligned)
    const attackTZone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_ATTACK_T
        : UI_ZONES.OPPONENT_ACTIVE_ATTACK_T;
    this.scene.tweens.add({
      targets: this.attackT,
      x: attackTZone.x + offset,
      y: attackTZone.y + attackTZone.height / 2,
      duration: duration,
      ease: "Power2",
    });

    // Animate attack X (left-aligned)
    const attackXZone =
      this.owner === "player"
        ? UI_ZONES.PLAYER_ACTIVE_ATTACK_X
        : UI_ZONES.OPPONENT_ACTIVE_ATTACK_X;
    this.scene.tweens.add({
      targets: this.attackX,
      x: attackXZone.x + offset,
      y: attackXZone.y + attackXZone.height / 2,
      duration: duration,
      ease: "Power2",
    });

    // Animate DP indicators (relative offset)
    this.dpIndicators.forEach((indicator) => {
      this.scene.tweens.add({
        targets: indicator,
        x: offset,
        duration: duration,
        ease: "Power2",
      });
    });
  }

  /**
   * Update DP indicators based on DP count
   * Fills the first N indicators, unfills the rest
   * @param dpCount - Number of DP (0-8)
   */
  public updateDPIndicators(dpCount: number): void {
    const count = Math.min(Math.max(dpCount, 0), 8); // Clamp to 0-8
    this.dpIndicators.forEach((indicator, index) => {
      indicator.setFilled(index < count);
    });
  }

  /**
   * Set active digimon data (name, attack values, and X effect)
   * Called when a digimon is set as active
   * @param cardData - Card data with penalties applied
   */
  public setActiveDigimon(cardData: {
    name: string;
    cPow: number;
    tPow: number;
    xPow: number;
    xEffect: string;
  }): void {
    console.log(
      `📋 [BattleBoardActiveArea] Setting active digimon: ${cardData.name}`,
    );

    // Update digimon name (no animation)
    this.digimonName.setTextAnimated(cardData.name.toUpperCase(), false);

    // Update attack values (with animation)
    this.attackC.updateValue(cardData.cPow, 300);
    this.attackT.updateValue(cardData.tPow, 300);
    this.attackX.updateValue(cardData.xPow, 300);

    // Update X effect text (no animation)
    this.xEffect.setTextAnimated(cardData.xEffect, false);
  }

  /**
   * Clear active digimon data
   * Called when active digimon is removed
   */
  public clearActiveDigimon(): void {
    console.log(`🗑️ [BattleBoardActiveArea] Clearing active digimon`);

    this.digimonName.setTextAnimated("", false);
    this.attackC.updateValue(0, 300);
    this.attackT.updateValue(0, 300);
    this.attackX.updateValue(0, 300);
    this.xEffect.setTextAnimated("", false);
  }

  /**
   * Destroy all UI elements
   */
  public destroy(): void {
    this.dpTotal.destroy();
    this.digimonName.destroy();
    this.xEffect.destroy();
    this.attackC.destroy();
    this.attackT.destroy();
    this.attackX.destroy();
    this.dpIndicators.forEach((indicator) => indicator.destroy());
  }
}
