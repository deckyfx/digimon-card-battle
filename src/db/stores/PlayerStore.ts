import { db } from "@src/db";
import { players } from "@src/db/schema";
import { eq, asc } from "drizzle-orm";
import type { Player } from "@src/db/schema";

/**
 * PlayerStore
 * Handles all player-related database operations
 */
export class PlayerStore {
  /**
   * Find player by ID
   *
   * @param playerId - Player ID
   * @returns Player object or null if not found
   */
  static async findById(playerId: string): Promise<Player | null> {
    const result = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    return result[0] || null;
  }

  /**
   * Update player display name
   * Verifies ownership before updating
   *
   * @param playerId - Player ID to update
   * @param displayName - New display name
   * @param userId - User ID for ownership verification
   * @returns Updated player or null if not found/unauthorized
   * @throws Error if player doesn't belong to user
   */
  static async updateDisplayName(
    playerId: string,
    displayName: string,
    userId: number,
  ): Promise<Player | null> {
    // Get player to verify ownership
    const player = await this.findById(playerId);

    if (!player) {
      return null;
    }

    // Verify ownership
    if (player.userId !== userId) {
      throw new Error("You can only update your own profile");
    }

    // Update display name
    const result = await db
      .update(players)
      .set({ displayName })
      .where(eq(players.id, playerId))
      .returning();

    return result[0] || null;
  }

  /**
   * Get all players sorted by name
   *
   * @returns Array of all players
   */
  static async getAllPlayers(): Promise<Player[]> {
    return await db.select().from(players).orderBy(asc(players.name));
  }

  /**
   * Find player by user ID
   *
   * @param userId - User ID
   * @returns Player object or null if not found
   */
  static async findByUserId(userId: number): Promise<Player | null> {
    const result = await db
      .select()
      .from(players)
      .where(eq(players.userId, userId))
      .limit(1);

    return result[0] || null;
  }
}
