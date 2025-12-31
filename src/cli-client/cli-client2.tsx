#!/usr/bin/env bun
/**
 * CLI Client 2 - Visual terminal client for Player 2 (Taichi)
 */
import React from "react";
import { render } from "ink";
import { App } from "./App";

const WS_URL = "ws://localhost:10020/ws/new-battle-system";
const BATTLE_ID = "test-battle-1";
const PLAYER_ID = "b3fc638b-8eb2-46be-8289-2ac90c85e476"; // Taichi's UUID

console.clear();
console.log("🎮 CLI Client 2 (Taichi/P2) - Visual Mode\n");

render(
  <App
    playerId={PLAYER_ID}
    wsUrl={WS_URL}
    battleId={BATTLE_ID}
    playerName="Taichi (P2)"
    playerKey="p2"
  />
);
