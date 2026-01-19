import { drizzle } from "drizzle-orm/bun-sqlite";
import { Database } from "bun:sqlite";
import * as schema from "./schema";

// Initialize SQLite database
const sqlite = new Database("./data/db.sqlite", { create: true });

// Create Drizzle instance
export const db = drizzle(sqlite, { schema });

export * from "./schema";
