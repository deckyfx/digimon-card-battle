/**
 * BattleAnimations - High-level API for battle animations
 *
 * Provides game-specific animation methods for:
 * - Attack animations (circle, triangle, cross)
 * - Damage/hit animations
 * - Support card animations
 * - Digivolution animations
 * - Card play animations
 *
 * Usage:
 * ```typescript
 * const battleAnims = new BattleAnimations(scene);
 *
 * // Play attack animation
 * await battleAnims.playAttackAnimation(AttackType.CIRCLE, { x: 400, y: 300 });
 *
 * // Play damage animation
 * await battleAnims.playDamageAnimation(targetSprite);
 * ```
 */

import Phaser from "phaser";
import { AnimationManager } from "../managers/AnimationManager";
import type { TargetPosition, PlaybackOptions, AnimationTarget } from "@decky.fx/rmmv-animation-player";
import { AttackType } from "@game/types";

/**
 * Battle animation IDs (maps to animation.id in animations.json)
 *
 * Using IDs is more efficient than name lookups!
 */
export const BATTLE_ANIMATION_IDS = {
  // Attack animations (customize to match your animations.json IDs)
  ATTACK_CIRCLE: 1,     // Default: Use animation ID 1 for circle attacks
  ATTACK_TRIANGLE: 2,   // Default: Use animation ID 2 for triangle attacks
  ATTACK_CROSS: 3,      // Default: Use animation ID 3 for cross attacks

  // Damage/hit animations
  DAMAGE_HIT: 4,
  DAMAGE_CRITICAL: 5,

  // Support animations
  SUPPORT_HEAL: 6,
  SUPPORT_BUFF: 7,
  SUPPORT_DEBUFF: 8,

  // Digivolution
  DIGIVOLUTION: 9,

  // Card animations
  CARD_DRAW: 10,
  CARD_PLAY: 11,
  CARD_DISCARD: 12,
} as const;

/**
 * Battle animations helper class
 */
export class BattleAnimations {
  private scene: Phaser.Scene;
  private animManager: AnimationManager;

  /**
   * Create battle animations helper
   *
   * @param scene - Phaser scene instance
   */
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.animManager = AnimationManager.getInstance();
  }

  /**
   * Play attack animation based on attack type
   *
   * @param attackType - Attack type (circle, triangle, cross)
   * @param target - Target position or sprite
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playAttackAnimation(
    attackType: AttackType,
    target: AnimationTarget | TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    const animationId = this.getAttackAnimationId(attackType);

    // Check if animation exists
    if (!this.animManager.isRegistered(animationId)) {
      console.warn(`[BattleAnimations] Attack animation ID ${animationId} not registered`);

      // FALLBACK: Try to use any available animation for testing
      const availableIds = this.animManager.getRegisteredIds();
      if (availableIds.length > 0) {
        const fallbackId = availableIds[0]!;
        console.warn(`[BattleAnimations] Using fallback animation ID: ${fallbackId}`);
        const position = this.extractPosition(target);
        await this.animManager.play(fallbackId, position, options);
        return;
      } else {
        console.warn(`[BattleAnimations] No animations available`);
        return;
      }
    }

    // Get position from target
    const position = this.extractPosition(target);

    // Play animation by ID (most efficient!)
    await this.animManager.play(animationId, position, options);
  }

  /**
   * Play damage/hit animation
   *
   * @param target - Target sprite or position
   * @param critical - Whether this is a critical hit
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playDamageAnimation(
    target: AnimationTarget | TargetPosition,
    critical = false,
    options?: PlaybackOptions
  ): Promise<void> {
    const animationId = critical
      ? BATTLE_ANIMATION_IDS.DAMAGE_CRITICAL
      : BATTLE_ANIMATION_IDS.DAMAGE_HIT;

    if (!this.animManager.isRegistered(animationId)) {
      console.warn(`[BattleAnimations] Damage animation ID ${animationId} not registered`);
      return;
    }

    const position = this.extractPosition(target);
    await this.animManager.play(animationId, position, options);
  }

  /**
   * Play support card animation
   *
   * @param supportType - Support type (heal, buff, debuff)
   * @param target - Target sprite or position
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playSupportAnimation(
    supportType: "heal" | "buff" | "debuff",
    target: AnimationTarget | TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    const animationId = this.getSupportAnimationId(supportType);

    if (!this.animManager.isRegistered(animationId)) {
      console.warn(`[BattleAnimations] Support animation ID ${animationId} not registered`);
      return;
    }

    const position = this.extractPosition(target);
    await this.animManager.play(animationId, position, options);
  }

  /**
   * Play digivolution animation
   *
   * @param target - Target card sprite or position
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playDigivolutionAnimation(
    target: AnimationTarget | TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    const animationId = BATTLE_ANIMATION_IDS.DIGIVOLUTION;

    if (!this.animManager.isRegistered(animationId)) {
      console.warn(`[BattleAnimations] Digivolution animation ID ${animationId} not registered`);
      return;
    }

    const position = this.extractPosition(target);
    await this.animManager.play(animationId, position, options);
  }

  /**
   * Play card action animation (draw, play, discard)
   *
   * @param action - Card action type
   * @param target - Target position
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playCardAnimation(
    action: "draw" | "play" | "discard",
    target: TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    const animationId = this.getCardAnimationId(action);

    if (!this.animManager.isRegistered(animationId)) {
      console.warn(`[BattleAnimations] Card animation ID ${animationId} not registered`);
      return;
    }

    await this.animManager.play(animationId, target, options);
  }

  /**
   * Play animation by ID (generic method - most efficient!)
   *
   * @param animationId - Animation ID from animations.json
   * @param target - Target position or sprite
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playAnimationById(
    animationId: number,
    target: AnimationTarget | TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    if (!this.animManager.isRegistered(animationId)) {
      console.warn(`[BattleAnimations] Animation ID ${animationId} not registered`);
      return;
    }

    const position = this.extractPosition(target);
    await this.animManager.play(animationId, position, options);
  }

  /**
   * Play animation by name (fallback method - less efficient than ID)
   *
   * @param animationName - Animation name
   * @param target - Target position or sprite
   * @param options - Playback options
   * @returns Promise that resolves when animation completes
   */
  public async playAnimationByName(
    animationName: string,
    target: AnimationTarget | TargetPosition,
    options?: PlaybackOptions
  ): Promise<void> {
    if (!this.animManager.isRegisteredByName(animationName)) {
      console.warn(`[BattleAnimations] Animation "${animationName}" not registered`);
      return;
    }

    const position = this.extractPosition(target);
    await this.animManager.playByName(animationName, position, options);
  }

  /**
   * Stop all active animations
   */
  public stopAll(): void {
    this.animManager.stopAll();
  }

  /**
   * Get animation ID for attack type
   */
  private getAttackAnimationId(attackType: AttackType): number {
    switch (attackType) {
      case AttackType.CIRCLE:
        return BATTLE_ANIMATION_IDS.ATTACK_CIRCLE;
      case AttackType.TRIANGLE:
        return BATTLE_ANIMATION_IDS.ATTACK_TRIANGLE;
      case AttackType.CROSS:
        return BATTLE_ANIMATION_IDS.ATTACK_CROSS;
      default:
        throw new Error(`Invalid AttackType: ${attackType satisfies never}`);
    }
  }

  /**
   * Get animation ID for support type
   */
  private getSupportAnimationId(supportType: "heal" | "buff" | "debuff"): number {
    switch (supportType) {
      case "heal":
        return BATTLE_ANIMATION_IDS.SUPPORT_HEAL;
      case "buff":
        return BATTLE_ANIMATION_IDS.SUPPORT_BUFF;
      case "debuff":
        return BATTLE_ANIMATION_IDS.SUPPORT_DEBUFF;
    }
  }

  /**
   * Get animation ID for card action
   */
  private getCardAnimationId(action: "draw" | "play" | "discard"): number {
    switch (action) {
      case "draw":
        return BATTLE_ANIMATION_IDS.CARD_DRAW;
      case "play":
        return BATTLE_ANIMATION_IDS.CARD_PLAY;
      case "discard":
        return BATTLE_ANIMATION_IDS.CARD_DISCARD;
    }
  }

  /**
   * Extract position from AnimationTarget or TargetPosition
   */
  private extractPosition(target: AnimationTarget | TargetPosition): TargetPosition {
    return {
      x: target.x ?? 0,
      y: target.y ?? 0,
    };
  }
}
