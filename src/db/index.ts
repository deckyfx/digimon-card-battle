import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema";

/**
 * SQLite database connection using Bun's native driver
 */
const sqlite = new Database("data/digimon.db", { create: true });

// Enable WAL mode for better concurrent read performance
sqlite.run("PRAGMA journal_mode = WAL;");

/**
 * Drizzle ORM instance with schema
 */
export const db = drizzle(sqlite, { schema });

/**
 * Raw SQLite database access for advanced operations
 */
export { sqlite };

/**
 * Re-export schema for convenience
 */
export * from "./schema";
