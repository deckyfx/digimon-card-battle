import { db } from "@src/db";
import { battleRooms, players } from "@src/db/schema";
import { eq, and, or } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { nanoid } from "nanoid";
import type { BattleRoom, Player } from "@src/db/schema";

// Create aliased references for joining players table twice
const player1 = alias(players, "player1");
const player2 = alias(players, "player2");

/**
 * Battle room status type
 * Note: "ready" state removed - ready tracking handled in-memory by BattleManager/WebSocket
 */
export type BattleRoomStatus = "waiting" | "in_progress" | "completed" | "cancelled";

/**
 * Battle room with player details
 */
export interface BattleRoomWithPlayers extends BattleRoom {
  player1: Player;
  player2: Player;
  winner?: Player;
}

/**
 * BattleRoomStore
 * Handles all battle room-related database operations
 * Provides single source of truth for battle room state management
 */
export class BattleRoomStore {
  /**
   * Create a new battle room
   *
   * @param player1Id - First player ID (challenger)
   * @param player2Id - Second player ID (challenged)
   * @returns Created battle room with player details
   */
  static async createRoom(player1Id: string, player2Id: string): Promise<BattleRoomWithPlayers> {
    // Validate players exist
    const [p1, p2] = await Promise.all([
      db.select().from(players).where(eq(players.id, player1Id)).limit(1),
      db.select().from(players).where(eq(players.id, player2Id)).limit(1),
    ]);

    if (!p1[0]) {
      throw new Error(`Player 1 not found: ${player1Id}`);
    }
    if (!p2[0]) {
      throw new Error(`Player 2 not found: ${player2Id}`);
    }

    // Check if either player is already in an active room
    const activeRooms = await this.getActiveRoomsByPlayers([player1Id, player2Id]);
    if (activeRooms.length > 0) {
      const room = activeRooms[0]!;
      throw new Error(
        `Player already in active battle room: ${room.id} (status: ${room.status})`
      );
    }

    // Create room
    const roomId = nanoid(10);
    const now = new Date();

    await db.insert(battleRooms).values({
      id: roomId,
      player1Id,
      player2Id,
      status: "waiting",
      createdAt: now,
    });

    // Return room with player details
    const room = await this.getRoomById(roomId);
    if (!room) {
      throw new Error("Failed to create battle room");
    }

    return room;
  }

  /**
   * Get battle room by ID with player details
   *
   * @param roomId - Battle room ID
   * @returns Battle room with player details or null if not found
   */
  static async getRoomById(roomId: string): Promise<BattleRoomWithPlayers | null> {
    const result = await db
      .select({
        room: battleRooms,
        player1: player1,
        player2: player2,
      })
      .from(battleRooms)
      .leftJoin(player1, eq(battleRooms.player1Id, player1.id))
      .leftJoin(player2, eq(battleRooms.player2Id, player2.id))
      .where(eq(battleRooms.id, roomId))
      .limit(1);

    if (!result[0] || !result[0].player1 || !result[0].player2) {
      return null;
    }

    // Get winner if exists
    let winner: Player | undefined;
    if (result[0].room.winnerId) {
      const winnerResult = await db
        .select()
        .from(players)
        .where(eq(players.id, result[0].room.winnerId))
        .limit(1);
      winner = winnerResult[0];
    }

    return {
      ...result[0].room,
      player1: result[0].player1,
      player2: result[0].player2,
      winner,
    };
  }

  /**
   * Get active battle rooms for specific players
   * Active means status is waiting, ready, or in_progress
   *
   * @param playerIds - Array of player IDs to check
   * @returns Array of active battle rooms
   */
  static async getActiveRoomsByPlayers(playerIds: string[]): Promise<BattleRoom[]> {
    if (playerIds.length === 0) return [];

    const conditions = playerIds.map((playerId) =>
      or(eq(battleRooms.player1Id, playerId), eq(battleRooms.player2Id, playerId))
    );

    const result = await db
      .select()
      .from(battleRooms)
      .where(
        and(
          or(...conditions),
          or(
            eq(battleRooms.status, "waiting"),
            eq(battleRooms.status, "in_progress")
          )
        )
      );

    return result;
  }


  /**
   * Update battle room status
   *
   * @param roomId - Battle room ID
   * @param status - New status
   * @returns Updated battle room
   */
  static async updateRoomStatus(
    roomId: string,
    status: BattleRoomStatus
  ): Promise<BattleRoomWithPlayers> {
    const room = await this.getRoomById(roomId);

    if (!room) {
      throw new Error(`Battle room not found: ${roomId}`);
    }

    const updates: Partial<BattleRoom> = { status };

    // Set timestamps based on status
    if (status === "in_progress" && !room.startedAt) {
      updates.startedAt = new Date();
    } else if (status === "completed" || status === "cancelled") {
      updates.endedAt = new Date();
    }

    await db.update(battleRooms).set(updates).where(eq(battleRooms.id, roomId));

    const updatedRoom = await this.getRoomById(roomId);
    if (!updatedRoom) {
      throw new Error("Failed to get updated room");
    }

    return updatedRoom;
  }

  /**
   * Set battle winner and mark as completed
   *
   * @param roomId - Battle room ID
   * @param winnerId - Winner player ID (or null for draw)
   * @returns Updated battle room
   */
  static async setWinner(
    roomId: string,
    winnerId: string | null
  ): Promise<BattleRoomWithPlayers> {
    const room = await this.getRoomById(roomId);

    if (!room) {
      throw new Error(`Battle room not found: ${roomId}`);
    }

    if (winnerId && winnerId !== room.player1Id && winnerId !== room.player2Id) {
      throw new Error(`Winner ${winnerId} is not a participant in room ${roomId}`);
    }

    await db
      .update(battleRooms)
      .set({
        winnerId,
        status: "completed",
        endedAt: new Date(),
      })
      .where(eq(battleRooms.id, roomId));

    const updatedRoom = await this.getRoomById(roomId);
    if (!updatedRoom) {
      throw new Error("Failed to get updated room");
    }

    return updatedRoom;
  }

  /**
   * Get all battle rooms (for admin/debugging)
   *
   * @param limit - Maximum number of rooms to return
   * @returns Array of battle rooms with player details
   */
  static async getAllRooms(limit: number = 50): Promise<BattleRoomWithPlayers[]> {
    const results = await db
      .select({
        room: battleRooms,
        player1: player1,
        player2: player2,
      })
      .from(battleRooms)
      .leftJoin(player1, eq(battleRooms.player1Id, player1.id))
      .leftJoin(player2, eq(battleRooms.player2Id, player2.id))
      .orderBy(battleRooms.createdAt)
      .limit(limit);

    const rooms: BattleRoomWithPlayers[] = [];

    for (const result of results) {
      if (!result.player1 || !result.player2) continue;

      let winner: Player | undefined;
      if (result.room.winnerId) {
        const winnerResult = await db
          .select()
          .from(players)
          .where(eq(players.id, result.room.winnerId))
          .limit(1);
        winner = winnerResult[0];
      }

      rooms.push({
        ...result.room,
        player1: result.player1,
        player2: result.player2,
        winner,
      });
    }

    return rooms;
  }

  /**
   * Cancel a battle room
   *
   * @param roomId - Battle room ID
   * @returns Updated battle room
   */
  static async cancelRoom(roomId: string): Promise<BattleRoomWithPlayers> {
    return this.updateRoomStatus(roomId, "cancelled");
  }

  /**
   * Check if player is in room
   *
   * @param roomId - Battle room ID
   * @param playerId - Player ID
   * @returns True if player is in room
   */
  static async isPlayerInRoom(roomId: string, playerId: string): Promise<boolean> {
    const room = await this.getRoomById(roomId);
    if (!room) return false;

    return room.player1Id === playerId || room.player2Id === playerId;
  }

  /**
   * Delete a battle room from database
   * Used for cleanup when players disconnect or room becomes invalid
   *
   * @param roomId - Battle room ID to delete
   * @returns True if room was deleted, false if not found
   */
  static async deleteRoom(roomId: string): Promise<boolean> {
    const room = await this.getRoomById(roomId);
    if (!room) {
      return false;
    }

    await db.delete(battleRooms).where(eq(battleRooms.id, roomId));
    console.log(`🗑️  Deleted battle room from database: ${roomId}`);
    return true;
  }
}
