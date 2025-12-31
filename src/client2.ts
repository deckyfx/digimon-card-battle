/**
 * Client 2 - REPL WebSocket client for new-battle-system
 * Connects as Player 2 "Taichi"
 */

import { REPLClient } from "./REPLClient";

const WS_URL = "ws://localhost:10020/ws/new-battle-system";
const BATTLE_ID = "test-battle-1";
const PLAYER_ID = "b3fc638b-8eb2-46be-8289-2ac90c85e476"; // Taichi's UUID from database

console.log("🎮 Client 2 (Taichi) - REPL Mode");

// Create and start REPL client
const repl = new REPLClient(PLAYER_ID, WS_URL, BATTLE_ID, "P2", "p2");
repl.start();
