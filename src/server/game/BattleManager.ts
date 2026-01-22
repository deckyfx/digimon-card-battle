import type { ElysiaWS } from "elysia/ws";
import { BattleGame } from "./BattleGame";

/**
 * BattleManager
 * Singleton that manages all active battle instances
 * Now works with battle room IDs from the database
 */
/**
 * Ready state tracking per room
 */
interface RoomReadyState {
  player1Ready: boolean;
  player2Ready: boolean;
}

class BattleManager {
  private battles = new Map<string, BattleGame>(); // key: roomId
  private playerToBattle = new Map<string, string>(); // key: playerId, value: roomId
  private wsToBattle = new Map<ElysiaWS, string>(); // key: ws, value: roomId
  private roomReadyStates = new Map<string, RoomReadyState>(); // key: roomId, value: ready state

  /**
   * Create a new battle instance using room ID
   * Room ID should already exist in the database
   */
  createBattleForRoom(
    roomId: string,
    player1Id: string,
    player1Name: string,
    player2Id: string,
    player2Name: string,
  ): BattleGame {
    // Check if room already has a battle
    if (this.battles.has(roomId)) {
      throw new Error(`Battle already exists for room ${roomId}`);
    }

    // Check if players are already in a battle
    if (this.playerToBattle.has(player1Id)) {
      const existingRoomId = this.playerToBattle.get(player1Id);
      throw new Error(`Player 1 ${player1Id} is already in battle room ${existingRoomId}`);
    }
    if (this.playerToBattle.has(player2Id)) {
      const existingRoomId = this.playerToBattle.get(player2Id);
      throw new Error(`Player 2 ${player2Id} is already in battle room ${existingRoomId}`);
    }

    // Create new battle instance with room ID
    const battle = new BattleGame(roomId, player1Id, player1Name, player2Id, player2Name);

    // Store battle using room ID
    this.battles.set(roomId, battle);
    this.playerToBattle.set(player1Id, roomId);
    this.playerToBattle.set(player2Id, roomId);

    console.log(`✅ Battle created for room: ${roomId}`);
    console.log(`   Players: ${player1Name} vs ${player2Name}`);
    console.log(`   Active battles: ${this.battles.size}`);

    return battle;
  }

  /**
   * @deprecated Use createBattleForRoom instead
   * Legacy method for backwards compatibility
   */
  createBattle(
    challengerId: string,
    challengerName: string,
    challengedId: string,
    challengedName: string,
  ): BattleGame {
    // Generate a temporary room ID for legacy calls
    const tempRoomId = `legacy_${challengerId}_${challengedId}`;
    return this.createBattleForRoom(
      tempRoomId,
      challengerId,
      challengerName,
      challengedId,
      challengedName
    );
  }

  /**
   * Get battle by room ID
   */
  getBattle(roomId: string): BattleGame | undefined {
    return this.battles.get(roomId);
  }

  /**
   * Get battle by player ID
   */
  getBattleByPlayer(playerId: string): BattleGame | undefined {
    const roomId = this.playerToBattle.get(playerId);
    return roomId ? this.battles.get(roomId) : undefined;
  }

  /**
   * Get battle by WebSocket
   */
  getBattleByWs(ws: ElysiaWS): BattleGame | undefined {
    console.log(`🔍 Looking up battle for WS, map has ${this.wsToBattle.size} entries`);
    console.log(`🔍 WS has entry in map: ${this.wsToBattle.has(ws)}`);
    console.log(`🔍 WS readyState: ${ws.readyState}`);

    const roomId = this.wsToBattle.get(ws);
    console.log(`🔍 Retrieved roomId from map: ${roomId}`);

    if (roomId) {
      const battle = this.battles.get(roomId);
      console.log(`🔍 Battle found for room ${roomId}: ${!!battle}`);
      return battle;
    }

    console.warn(`⚠️ No roomId found for WebSocket`);
    return undefined;
  }

  /**
   * Get room ID by player ID
   */
  getRoomIdByPlayer(playerId: string): string | undefined {
    return this.playerToBattle.get(playerId);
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
      const roomId = this.playerToBattle.get(playerId);
      if (roomId) {
        console.log(`🔗 Registering WS for player ${playerId} in room ${roomId}`);
        this.wsToBattle.set(ws, roomId);
        console.log(`📊 wsToBattle now has ${this.wsToBattle.size} entries`);
        console.log(`📊 WS readyState: ${ws.readyState}`);
        console.log(`✅ Player ${playerId} connected to battle room ${roomId}`);
      }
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
   * Mark a player as ready in a room
   * Returns true if both players are now ready
   */
  setPlayerReady(roomId: string, playerId: string): boolean {
    // Get or create ready state for room
    let readyState = this.roomReadyStates.get(roomId);
    if (!readyState) {
      readyState = { player1Ready: false, player2Ready: false };
      this.roomReadyStates.set(roomId, readyState);
    }

    // Get battle to determine which player this is
    const battle = this.battles.get(roomId);
    if (!battle) {
      console.warn(`⚠️ Cannot set ready: battle not found for room ${roomId}`);
      return false;
    }

    const state = battle.getState();

    // Determine if this is player1 or player2 and mark ready
    if (state.player1.playerId === playerId) {
      readyState.player1Ready = true;
      console.log(`✅ Player 1 (${playerId}) is ready in room ${roomId}`);
    } else if (state.player2.playerId === playerId) {
      readyState.player2Ready = true;
      console.log(`✅ Player 2 (${playerId}) is ready in room ${roomId}`);
    } else {
      console.warn(`⚠️ Player ${playerId} not found in battle room ${roomId}`);
      return false;
    }

    // Check if both players are ready
    const bothReady = readyState.player1Ready && readyState.player2Ready;
    if (bothReady) {
      console.log(`🎮 Both players ready in room ${roomId} - game can start!`);
    }

    return bothReady;
  }

  /**
   * Check if both players are ready in a room
   */
  areBothPlayersReady(roomId: string): boolean {
    const readyState = this.roomReadyStates.get(roomId);
    return readyState ? readyState.player1Ready && readyState.player2Ready : false;
  }

  /**
   * Get ready state for a room
   */
  getRoomReadyState(roomId: string): RoomReadyState | undefined {
    return this.roomReadyStates.get(roomId);
  }

  /**
   * End a battle and cleanup resources
   */
  endBattle(roomId: string): void {
    const battle = this.battles.get(roomId);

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
    this.battles.delete(roomId);

    // Remove ready state
    this.roomReadyStates.delete(roomId);

    console.log(`🏁 Battle ended for room: ${roomId}`);
    console.log(`   Active battles: ${this.battles.size}`);
  }

  /**
   * End battle by player ID
   */
  endBattleByPlayer(playerId: string): void {
    const roomId = this.playerToBattle.get(playerId);
    if (roomId) {
      this.endBattle(roomId);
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

  /**
   * Clear all in-memory state (admin only)
   * Used when purging battle_rooms table to sync state
   */
  clearAllState(): void {
    const battleCount = this.battles.size;

    // Cleanup all battles
    for (const battle of this.battles.values()) {
      battle.cleanup();
    }

    // Clear all maps
    this.battles.clear();
    this.playerToBattle.clear();
    this.wsToBattle.clear();
    this.roomReadyStates.clear();

    console.log(`🗑️  Cleared all BattleManager state (${battleCount} battles)`);
  }
}

// Singleton instance
export const battleManager = new BattleManager();
