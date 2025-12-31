/**
 * Client 1 - REPL WebSocket client for new-battle-system
 * Connects as Player 1 "Mameo"
 */

import { REPLClient } from "./REPLClient";

const WS_URL = "ws://localhost:10020/ws/new-battle-system";
const BATTLE_ID = "test-battle-1";
const PLAYER_ID = "187b0844-6200-43cf-8208-a7383eaf427d"; // Mameo's UUID from database

console.log("🎮 Client 1 (Mameo) - REPL Mode");

// Create and start REPL client
const repl = new REPLClient(PLAYER_ID, WS_URL, BATTLE_ID, "P1", "p1");
repl.start();
