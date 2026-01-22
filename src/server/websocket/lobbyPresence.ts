import type {
  LobbyMessagePayload,
  OutgoingMessagePayload,
} from "@plugins/websocketLobby";
import type { ElysiaWS } from "elysia/ws";
import { tryErrorSync } from "@utils/tryError";

/**
 * Player presence in lobby
 */
interface LobbyPlayer {
  playerId: string;
  displayName: string;
  joinedAt: number;
  ws: ElysiaWS;
}

/**
 * Active battle match data
 */
export interface ActiveMatch {
  player1Id: string;
  player1Name: string;
  player2Id: string;
  player2Name: string;
  startedAt: number;
}

/**
 * Incoming WebSocket message types (from client)
 * Using types from websocketLobby.ts for single source of truth
 */
export type LobbyMessage = LobbyMessagePayload;

/**
 * Outgoing WebSocket message types (to client)
 * Using types from websocketLobby.ts for single source of truth
 */
type OutgoingMessage = OutgoingMessagePayload;

/**
 * Lobby presence manager
 * Tracks all players currently in the lobby and active matches
 */
class LobbyPresenceManager {
  private players = new Map<string, LobbyPlayer>();
  private wsToPlayerId = new Map<ElysiaWS, string>();
  private activeMatches = new Map<string, ActiveMatch>(); // key: playerId

  /**
   * Handle player joining the lobby
   */
  join(playerId: string, displayName: string, ws: ElysiaWS): void {
    console.log(`✅ Player joined lobby: ${displayName} (${playerId})`);

    // Add player to lobby
    const player: LobbyPlayer = {
      playerId,
      displayName,
      joinedAt: Date.now(),
      ws,
    };

    this.players.set(playerId, player);
    this.wsToPlayerId.set(ws, playerId);

    // Send full player list to the joining player
    this.sendToPlayer(playerId, {
      type: "players_list",
      players: this.getPlayersList(),
    });

    // Notify all other players about the new player
    this.broadcastExcept(playerId, {
      type: "player_joined",
      player: {
        playerId: player.playerId,
        displayName: player.displayName,
        joinedAt: player.joinedAt,
      },
    });
  }

  /**
   * Handle player leaving the lobby
   */
  leave(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;

    console.log(`🚪 Player left lobby: ${player.displayName} (${playerId})`);

    this.players.delete(playerId);
    this.wsToPlayerId.delete(player.ws);

    this.broadcast({ type: "player_left", playerId });
  }

  /**
   * Handle WebSocket disconnection
   */
  handleDisconnect(ws: ElysiaWS): void {
    const playerId = this.wsToPlayerId.get(ws);
    if (playerId) {
      this.leave(playerId);
    }
  }

  /**
   * Get list of all players in lobby (without WebSocket references)
   */
  private getPlayersList() {
    return Array.from(this.players.values()).map((p) => ({
      playerId: p.playerId,
      displayName: p.displayName,
      joinedAt: p.joinedAt,
    }));
  }

  /**
   * Send message to specific player
   * Elysia WebSocket handles JSON serialization automatically for typed messages
   */
  private sendToPlayer(playerId: string, message: OutgoingMessage): void {
    const player = this.players.get(playerId);
    if (player?.ws.readyState === 1) {
      player.ws.send(message);
    }
  }

  /**
   * Broadcast message to all players
   * Elysia WebSocket handles JSON serialization automatically for typed messages
   */
  private broadcast(message: OutgoingMessage): void {
    this.players.forEach((player) => {
      if (player.ws.readyState === 1) {
        player.ws.send(message);
      }
    });
  }

  /**
   * Broadcast message to all players except one
   * Elysia WebSocket handles JSON serialization automatically for typed messages
   */
  private broadcastExcept(
    excludePlayerId: string,
    message: OutgoingMessage,
  ): void {
    this.players.forEach((player) => {
      if (player.playerId !== excludePlayerId && player.ws.readyState === 1) {
        player.ws.send(message);
      }
    });
  }

  /**
   * Get current player count
   */
  getPlayerCount(): number {
    return this.players.size;
  }

  /**
   * Check if player is in lobby
   */
  hasPlayer(playerId: string): boolean {
    return this.players.has(playerId);
  }

  /**
   * Create and store an active match
   */
  createMatch(matchData: ActiveMatch): void {
    this.activeMatches.set(matchData.player1Id, matchData);
    this.activeMatches.set(matchData.player2Id, matchData);
    console.log(
      `🎮 Match created: ${matchData.player1Name} vs ${matchData.player2Name}`,
    );
  }

  /**
   * Get active match for a player
   */
  getMatch(playerId: string): ActiveMatch | undefined {
    return this.activeMatches.get(playerId);
  }

  /**
   * End a match and remove it from storage
   */
  endMatch(playerId: string): void {
    const match = this.activeMatches.get(playerId);
    if (match) {
      this.activeMatches.delete(match.player1Id);
      this.activeMatches.delete(match.player2Id);
      console.log(
        `🏁 Match ended: ${match.player1Name} vs ${match.player2Name}`,
      );
    }
  }

  /**
   * Send challenge from one player to another
   */
  sendChallenge(
    challengerId: string,
    challengerName: string,
    targetId: string,
    targetName: string,
  ): boolean {
    if (!this.players.has(targetId)) {
      console.warn(
        `Cannot send challenge: target player ${targetId} not found`,
      );
      return false;
    }

    console.log(`🎯 ${challengerName} challenged ${targetName}`);

    this.sendToPlayer(targetId, {
      type: "challenge_received",
      challengerId,
      challengerName,
      targetId,
    });

    return true;
  }

  /**
   * Handle challenge response (accept/decline)
   * In new flow: acceptance doesn't create battle, just confirms acceptance
   * Challenger (Player 1) will create room via HTTP and notify via WebSocket
   */
  handleChallengeResponse(
    challengerId: string,
    targetId: string,
    targetName: string,
    accepted: boolean,
  ): void {
    const challenger = this.players.get(challengerId);
    const target = this.players.get(targetId);

    if (!challenger || !target) {
      console.warn(
        `Cannot send response: player not found (challenger: ${!!challenger}, target: ${!!target})`,
      );
      return;
    }

    if (accepted) {
      console.log(`✅ ${targetName} accepted challenge from ${challengerId}`);
      console.log(`   Waiting for challenger to create battle room...`);

      // Store match data for reference
      const matchData: ActiveMatch = {
        player1Id: challengerId,
        player1Name: challenger.displayName,
        player2Id: targetId,
        player2Name: targetName,
        startedAt: Date.now(),
      };

      this.createMatch(matchData);

      // Notify challenger that challenge was accepted
      // Challenger should now call POST /api/battle/rooms
      this.sendToPlayer(challengerId, {
        type: "challenge_accepted",
        challengerId,
        challengedId: targetId,
      });

      // Target (P2) will receive room_ready after challenger creates room
      console.log(`   P2 (${targetName}) waiting for room creation...`);
    } else {
      console.log(`❌ ${targetName} declined challenge from ${challengerId}`);

      this.sendToPlayer(challengerId, {
        type: "challenge_declined",
        targetId,
        targetName,
      });
    }
  }

  /**
   * Notify both players that battle room is ready
   * Called from HTTP handler after room creation (Step 6)
   */
  notifyRoomReady(
    roomId: string,
    challengerId: string,
    challengedId: string,
  ): void {
    console.log(`📢 Notifying players that room ${roomId} is ready`);

    this.sendToPlayer(challengerId, {
      type: "room_ready",
      roomId,
      challengerId,
      challengedId,
    });

    this.sendToPlayer(challengedId, {
      type: "room_ready",
      roomId,
      challengerId,
      challengedId,
    });
  }
}

// Singleton instance
export const lobbyPresence = new LobbyPresenceManager();

/**
 * Handle incoming lobby WebSocket messages
 */
export function handleLobbyMessage(ws: ElysiaWS, message: LobbyMessage): void {
  const [, error] = tryErrorSync(() => {
    switch (message.type) {
      case "join":
        lobbyPresence.join(message.playerId, message.displayName, ws);
        break;

      case "leave":
        lobbyPresence.leave(message.playerId);
        break;

      case "ping":
        ws.send({ type: "pong" });
        break;

      case "challenge":
        lobbyPresence.sendChallenge(
          message.challengerId,
          message.challengerName,
          message.targetId,
          message.targetName,
        );
        break;

      case "challenge_response":
        lobbyPresence.handleChallengeResponse(
          message.challengerId,
          message.targetId,
          message.targetName,
          message.accepted,
        );
        break;

      case "notify_room_ready":
        lobbyPresence.notifyRoomReady(
          message.roomId,
          message.challengerId,
          message.challengedId,
        );
        break;
    }
  });

  if (error) {
    console.error("Failed to handle lobby message:", error);
  }
}
