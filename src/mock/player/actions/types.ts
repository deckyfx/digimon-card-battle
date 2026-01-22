/**
 * Shared types for MockPlayer actions
 */

import type { MOCK_PLAYER_TENDENCY } from "../parameter";
import type { WSSubscribePayload as LobbyWSPayload } from "@plugins/websocketLobby";
import type { WSSubscribePayload as BattleWSPayload } from "@plugins/websocketBattle";

/**
 * Context type for MockPlayer workflow
 * Passed through all action flows
 * Uses EdenTreaty WebSocket types for full type safety
 */
export interface MockPlayerContext {
  // Configuration
  serverUrl: string;
  username: string;
  password: string;
  tendency: MOCK_PLAYER_TENDENCY;

  // Auth state
  playerId?: string;
  displayName?: string;

  // Lobby state (EdenTreaty WebSocket)
  lobbyWs?: LobbyWSPayload;
  lobbyConnected: boolean;
  playersInLobby: Array<{ playerId: string; displayName: string }>;

  // Challenge state
  challenged: boolean;
  challengerId?: string;
  challengerName?: string;

  // Battle state (EdenTreaty WebSocket)
  roomId?: string;
  battleWs?: BattleWSPayload;
}
