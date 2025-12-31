#!/usr/bin/env bun
/**
 * CLI Client 1 - Visual terminal client for Player 1 (Mameo)
 */
import React from "react";
import { render } from "ink";
import { App } from "./App";

const WS_URL = "ws://localhost:10020/ws/new-battle-system";
const BATTLE_ID = "test-battle-1";
const PLAYER_ID = "187b0844-6200-43cf-8208-a7383eaf427d"; // Mameo's UUID

console.clear();
console.log("🎮 CLI Client 1 (Mameo/P1) - Visual Mode\n");

render(
  <App
    playerId={PLAYER_ID}
    wsUrl={WS_URL}
    battleId={BATTLE_ID}
    playerName="Mameo (P1)"
    playerKey="p1"
  />
);
