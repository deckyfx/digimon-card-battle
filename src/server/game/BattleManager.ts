import type { ElysiaWS } from "elysia/ws";
import { BattleGame } from "./BattleGame";

/**
 * BattleManager
 * Singleton that manages all active battle instances
 */
class BattleManager {
  private battles = new Map<string, BattleGame>(); // key: battleId
  private playerToBattle = new Map<string, string>(); // key: playerId, value: battleId
  private wsToBattle = new Map<ElysiaWS, string>(); // key: ws, value: battleId

  /**
   * Create a new battle instance
   */
  createBattle(
    challengerId: string,
    challengerName: string,
    challengedId: string,
    challengedName: string,
  ): BattleGame {
    // Check if players are already in a battle
    if (this.playerToBattle.has(challengerId)) {
      throw new Error(`Challenger ${challengerId} is already in a battle`);
    }
    if (this.playerToBattle.has(challengedId)) {
      throw new Error(`Challenged ${challengedId} is already in a battle`);
    }

    // Create new battle instance
    const battle = new BattleGame(
      challengerId,
      challengerName,
      challengedId,
      challengedName,
    );

    const battleId = battle.getBattleId();

    // Store battle
    this.battles.set(battleId, battle);
    this.playerToBattle.set(challengerId, battleId);
    this.playerToBattle.set(challengedId, battleId);

    console.log(`✅ Battle created: ${battleId}`);
    console.log(`   Active battles: ${this.battles.size}`);

    return battle;
  }

  /**
   * Get battle by battle ID
   */
  getBattle(battleId: string): BattleGame | undefined {
    return this.battles.get(battleId);
  }

  /**
   * Get battle by player ID
   */
  getBattleByPlayer(playerId: string): BattleGame | undefined {
    const battleId = this.playerToBattle.get(playerId);
    return battleId ? this.battles.get(battleId) : undefined;
  }

  /**
   * Get battle by WebSocket
   */
  getBattleByWs(ws: ElysiaWS): BattleGame | undefined {
    const battleId = this.wsToBattle.get(ws);
    return battleId ? this.battles.get(battleId) : undefined;
  }

  /**
   * Connect player to their battle
   */
  connectPlayer(playerId: string, ws: ElysiaWS): BattleGame | null {
    const battle = this.getBattleByPlayer(playerId);

    if (!battle) {
      console.warn(`⚠️ No battle found for player ${playerId}`);
      return null;
    }

    const connected = battle.connectPlayer(playerId, ws);

    if (connected) {
      const battleId = battle.getBattleId();
      this.wsToBattle.set(ws, battleId);
      console.log(`✅ Player ${playerId} connected to battle ${battleId}`);
      return battle;
    }

    return null;
  }

  /**
   * Handle WebSocket disconnect
   */
  handleDisconnect(ws: ElysiaWS): void {
    const battle = this.getBattleByWs(ws);

    if (!battle) {
      return;
    }

    // Find player ID by checking both players in battle
    const state = battle.getState();
    let playerId: string | null = null;

    if (state.player1.ws === ws) {
      playerId = state.player1.playerId;
    } else if (state.player2.ws === ws) {
      playerId = state.player2.playerId;
    }

    if (playerId) {
      battle.disconnectPlayer(playerId);
      console.log(`🔌 Player ${playerId} disconnected from battle`);
    }

    this.wsToBattle.delete(ws);
  }

  /**
   * End a battle and cleanup resources
   */
  endBattle(battleId: string): void {
    const battle = this.battles.get(battleId);

    if (!battle) {
      return;
    }

    const state = battle.getState();

    // Remove player mappings
    this.playerToBattle.delete(state.player1.playerId);
    this.playerToBattle.delete(state.player2.playerId);

    // Remove WS mappings
    if (state.player1.ws) {
      this.wsToBattle.delete(state.player1.ws);
    }
    if (state.player2.ws) {
      this.wsToBattle.delete(state.player2.ws);
    }

    // Cleanup battle resources
    battle.cleanup();

    // Remove battle from map
    this.battles.delete(battleId);

    console.log(`🏁 Battle ended: ${battleId}`);
    console.log(`   Active battles: ${this.battles.size}`);
  }

  /**
   * End battle by player ID
   */
  endBattleByPlayer(playerId: string): void {
    const battleId = this.playerToBattle.get(playerId);
    if (battleId) {
      this.endBattle(battleId);
    }
  }

  /**
   * Get count of active battles
   */
  getActiveBattleCount(): number {
    return this.battles.size;
  }

  /**
   * Get all active battles (for debugging/admin)
   */
  getAllBattles(): BattleGame[] {
    return Array.from(this.battles.values());
  }
}

// Singleton instance
export const battleManager = new BattleManager();
