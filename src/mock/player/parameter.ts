/**
 * MockPlayer Configuration
 * Contains all constants to configure MockPlayer parameters like behavior, power, etc.
 */

export type MOCK_PLAYER_TENDENCY = "passive" | "active";

// Tendency: if passive it waits to be challenged, if active, it waits for any opponent and challenges them
export const MOCK_PLAYER_TENDENCY: MOCK_PLAYER_TENDENCY = "passive";

// Default connection parameters
// Examples:
// - Same machine: http://localhost:3000
// - Local network: http://192.168.1.100:3000
// - Using env PORT: http://localhost:${Bun.env.PORT}
export const DEFAULT_SERVER_URL = `http://localhost:${Bun.env.PORT || 3000}`;

// Player credentials - make sure this user exists in the database
export const PLAYER_CREDENTIALS = {
  username: "testuser",
  password: "password123", // Note: typo preserved from original DB field name
};
