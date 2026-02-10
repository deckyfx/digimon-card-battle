#!/usr/bin/env bun
/**
 * MockPlayer - Standalone headless player client
 * Acts like a real player: signs in, enters lobby, accepts/challenges
 *
 * Usage:
 *   bun run src/mock/player
 */

import { MockPlayerClient } from "./MockPlayerClient";
import { PLAYER_CREDENTIALS, DEFAULT_SERVER_URL, MOCK_PLAYER_TENDENCY } from "./parameter";

async function main() {
  console.log("🤖 Starting MockPlayer...");
  console.log(`   Server: ${DEFAULT_SERVER_URL}`);
  console.log(`   Username: ${PLAYER_CREDENTIALS.username}`);
  console.log(`   Tendency: ${MOCK_PLAYER_TENDENCY}`);

  // Create mock player client
  const client = new MockPlayerClient(
    DEFAULT_SERVER_URL,
    PLAYER_CREDENTIALS.username,
    PLAYER_CREDENTIALS.password,
    MOCK_PLAYER_TENDENCY
  );

  // Start the client (sign in → lobby → battle)
  await client.start();

  // Keep process alive
  console.log("✅ MockPlayer running. Press Ctrl+C to exit.");
}

main().catch((error) => {
  console.error("❌ MockPlayer error:", error);
  process.exit(1);
});
