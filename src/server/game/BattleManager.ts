import type { ElysiaWS } from "elysia/ws";
import { BattleGame } from "./BattleGame";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";

/**
 * BattleManager
 * Singleton that manages all active battle instances
 * Uses socket ID-based routing for O(1) lookups
 */

/**
 * Ready state tracking per room
 */
interface RoomReadyState {
  player1Ready: boolean;
  player2Ready: boolean;
}

/**
 * Connected WebSocket with player data
 * Single source of truth: Map by socket ID
 */
interface ConnectedBattlePlayer {
  playerId: string;
  roomId: string;
  ws: ElysiaWS;
}

class BattleManager {
  // Single source of truth: Map by socket ID (stable!)
  private connectedWS = new Map<string, ConnectedBattlePlayer>(); // socketId -> { playerId, roomId, ws }
  private battles = new Map<string, BattleGame>(); // key: roomId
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

    // Create new battle instance with room ID
    const battle = new BattleGame(roomId, player1Id, player1Name, player2Id, player2Name);

    // Store battle using room ID
    this.battles.set(roomId, battle);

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
   * Get battle by player ID (O(n) - searches through connected players)
   * Use getBattle(roomId) when possible for O(1) lookup
   */
  getBattleByPlayer(playerId: string): BattleGame | undefined {
    // Find roomId by searching connected players
    for (const connected of this.connectedWS.values()) {
      if (connected.playerId === playerId) {
        return this.battles.get(connected.roomId);
      }
    }
    return undefined;
  }

  /**
   * Get battle by socket ID (O(1))
   */
  getBattleBySocketId(socketId: string): BattleGame | undefined {
    const connected = this.connectedWS.get(socketId);
    return connected ? this.battles.get(connected.roomId) : undefined;
  }

  /**
   * Get room ID by player ID (O(n) - searches through connected players)
   */
  getRoomIdByPlayer(playerId: string): string | undefined {
    for (const connected of this.connectedWS.values()) {
      if (connected.playerId === playerId) {
        return connected.roomId;
      }
    }
    return undefined;
  }

  /**
   * Get room ID by socket ID (O(1))
   */
  getRoomIdBySocketId(socketId: string): string | undefined {
    return this.connectedWS.get(socketId)?.roomId;
  }

  /**
   * Get socket ID by player ID (O(n) - searches through connected players)
   */
  getSocketIdByPlayerId(playerId: string): string | null {
    for (const [socketId, connected] of this.connectedWS.entries()) {
      if (connected.playerId === playerId) {
        return socketId;
      }
    }
    return null;
  }

  /**
   * Connect player to their battle using socket ID
   * Socket ID is used for routing, player ID for game logic
   */
  connectPlayer(socketId: string, playerId: string, roomId: string, ws: ElysiaWS): BattleGame | null {
    const battle = this.battles.get(roomId);

    if (!battle) {
      console.warn(`⚠️ No battle found for room ${roomId}`);
      return null;
    }

    const connected = battle.connectPlayer(playerId, ws);

    if (connected) {
      // Store in single map by socket ID
      this.connectedWS.set(socketId, { playerId, roomId, ws });
      console.log(`✅ Player ${playerId} (socket ${socketId}) connected to battle room ${roomId}`);
      return battle;
    }

    return null;
  }


  /**
   * Handle WebSocket disconnect
   * Notifies remaining player and cleans up room
   */
  async handleDisconnect(socketId: string): Promise<void> {
    const connected = this.connectedWS.get(socketId);

    if (!connected) {
      return;
    }

    const { playerId, roomId } = connected;
    const battle = this.battles.get(roomId);

    if (battle) {
      battle.disconnectPlayer(playerId);
      console.log(`🔌 Player ${playerId} (socket ${socketId}) disconnected from battle ${roomId}`);

      // Get remaining player in room
      const state = battle.getState();
      const remainingPlayerId = state.player1.playerId === playerId
        ? state.player2.playerId
        : state.player1.playerId;

      // Find remaining player's socket
      for (const [otherSocketId, otherConnected] of this.connectedWS.entries()) {
        if (otherConnected.playerId === remainingPlayerId && otherConnected.roomId === roomId) {
          // Notify remaining player that opponent left
          otherConnected.ws.send({
            type: "opponent_left",
            message: "Your opponent has disconnected. Returning to lobby..."
          });
          console.log(`📢 Notified ${remainingPlayerId} (socket ${otherSocketId}) that opponent left`);
          break;
        }
      }

      // Cleanup: End battle and delete room
      await this.endBattleAndCleanup(roomId);
    }

    // Remove from connected map
    this.connectedWS.delete(socketId);
  }

  /**
   * End battle and cleanup both in-memory and database
   * Called when battle ends or player disconnects
   */
  private async endBattleAndCleanup(roomId: string): Promise<void> {
    const battle = this.battles.get(roomId);

    if (battle) {
      const state = battle.getState();

      // Remove all connected players for this room
      for (const [socketId, connected] of this.connectedWS.entries()) {
        if (connected.roomId === roomId) {
          this.connectedWS.delete(socketId);
        }
      }

      // Cleanup battle resources
      battle.cleanup();

      // Remove battle from map
      this.battles.delete(roomId);

      // Remove ready state
      this.roomReadyStates.delete(roomId);

      // Delete room from database
      await BattleRoomStore.deleteRoom(roomId);

      console.log(`🏁 Battle ended and cleaned up for room: ${roomId}`);
      console.log(`   Active battles: ${this.battles.size}`);
    }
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
   * End a battle and cleanup resources (both in-memory and database)
   */
  async endBattle(roomId: string): Promise<void> {
    await this.endBattleAndCleanup(roomId);
  }

  /**
   * End battle by player ID
   */
  async endBattleByPlayer(playerId: string): Promise<void> {
    const roomId = this.getRoomIdByPlayer(playerId);
    if (roomId) {
      await this.endBattle(roomId);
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
    this.connectedWS.clear();
    this.battles.clear();
    this.roomReadyStates.clear();

    console.log(`🗑️  Cleared all BattleManager state (${battleCount} battles)`);
  }
}

// Singleton instance
export const battleManager = new BattleManager();
