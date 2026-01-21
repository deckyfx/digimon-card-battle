import { db } from "@src/db";
import { users, players } from "@src/db/schema";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { User, Player } from "@src/db/schema";

/**
 * UserStore
 * Handles all user authentication and management operations
 * Single source of truth for user-related database operations
 */
export class UserStore {
  /**
   * Find user by username
   *
   * @param username - Username to search
   * @returns User object or null if not found
   */
  static async findByUsername(username: string): Promise<User | null> {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    return result[0] || null;
  }

  /**
   * Find user by ID
   *
   * @param id - User ID
   * @returns User object or null if not found
   */
  static async findById(id: number): Promise<User | null> {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    return result[0] || null;
  }

  /**
   * Create new user with corresponding player
   * Handles both user and player creation in a single operation
   *
   * @param username - Unique username
   * @param hashedPassword - Pre-hashed password
   * @param isAdmin - Admin status (default: false)
   * @returns Created user and player objects
   * @throws Error if username already exists
   */
  static async createUser(
    username: string,
    hashedPassword: string,
    isAdmin: boolean = false,
  ): Promise<{ user: User; player: Player }> {
    // Check if username already exists
    const existingUser = await this.findByUsername(username);
    if (existingUser) {
      throw new Error("Username already exists");
    }

    // Insert user
    const insertedUsers = await db
      .insert(users)
      .values({
        username,
        password: hashedPassword,
        isAdmin,
      })
      .returning();

    const user = insertedUsers[0];
    if (!user) {
      throw new Error("Failed to create user");
    }

    // Create corresponding player
    const insertedPlayers = await db
      .insert(players)
      .values({
        id: nanoid(),
        userId: user.id,
        name: username,
        displayName: username,
      })
      .returning();

    const player = insertedPlayers[0];
    if (!player) {
      throw new Error("Failed to create player");
    }

    return { user, player };
  }

  /**
   * Verify user credentials
   * This is the main authentication method
   *
   * @param username - Username
   * @param password - Plain text password to verify
   * @returns User object if credentials valid, null otherwise
   */
  static async verifyCredentials(
    username: string,
    password: string,
  ): Promise<User | null> {
    const user = await this.findByUsername(username);
    if (!user) {
      return null;
    }

    // Verify password using Bun's built-in password verification
    const isValid = await Bun.password.verify(password, user.password);
    if (!isValid) {
      return null;
    }

    return user;
  }

  /**
   * Hash password using Bun's built-in bcrypt
   *
   * @param password - Plain text password
   * @returns Hashed password
   */
  static async hashPassword(password: string): Promise<string> {
    return await Bun.password.hash(password);
  }

  /**
   * Get user with their player data
   *
   * @param userId - User ID
   * @returns User with player data or null
   */
  static async getUserWithPlayer(
    userId: number,
  ): Promise<(User & { player: Player }) | null> {
    const result = await db
      .select()
      .from(users)
      .leftJoin(players, eq(users.id, players.userId))
      .where(eq(users.id, userId))
      .limit(1);

    if (!result[0] || !result[0].players) {
      return null;
    }

    return {
      ...result[0].users,
      player: result[0].players,
    };
  }

  /**
   * Update user password
   *
   * @param userId - User ID
   * @param newPassword - New plain text password
   * @returns Success status
   */
  static async updatePassword(
    userId: number,
    newPassword: string,
  ): Promise<boolean> {
    const hashedPassword = await this.hashPassword(newPassword);

    const result = await db
      .update(users)
      .set({ password: hashedPassword })
      .where(eq(users.id, userId))
      .returning();

    return result.length > 0;
  }

  /**
   * Delete user (cascade will delete player)
   *
   * @param userId - User ID
   * @returns Success status
   */
  static async deleteUser(userId: number): Promise<boolean> {
    const result = await db
      .delete(users)
      .where(eq(users.id, userId))
      .returning();

    return result.length > 0;
  }

  /**
   * Get all users (admin function)
   *
   * @returns Array of all users
   */
  static async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }
}
