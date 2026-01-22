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
}

/**
 * Connected WebSocket with player data
 */
interface ConnectedPlayer {
  player: LobbyPlayer;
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
  // Single source of truth: Map by socket ID (stable!)
  private connectedWS = new Map<string, ConnectedPlayer>(); // socketId -> { player, ws }
  private activeMatches = new Map<string, ActiveMatch>(); // key: playerId

  /**
   * Handle player joining the lobby
   */
  join(socketId: string, playerId: string, displayName: string, ws: ElysiaWS): void {
    console.log(
      `✅ Player joined lobby: ${displayName} (${playerId}) Socket: ${socketId}`,
    );

    // Store player + ws by socket ID (single source of truth!)
    const player: LobbyPlayer = {
      playerId,
      displayName,
      joinedAt: Date.now(),
    };

    this.connectedWS.set(socketId, { player, ws });

    // First, send "connected" message so client learns its socket ID
    this.sendToSocket(socketId, {
      type: "connected",
      socketId,
      playerId,
      displayName,
    });

    // Send full player list to the joining player
    this.sendToSocket(socketId, {
      type: "players_list",
      players: this.getPlayersList(),
    });

    // Notify all other players about the new player
    this.broadcastExceptSocket(socketId, {
      type: "player_joined",
      player: {
        playerId: player.playerId,
        displayName: player.displayName,
        joinedAt: player.joinedAt,
      },
    });
  }

  /**
   * Handle player leaving the lobby (by socket ID)
   */
  leave(socketId: string): void {
    const connected = this.connectedWS.get(socketId);
    if (!connected) return;

    const { player } = connected;
    console.log(`🚪 Player left lobby: ${player.displayName} (${player.playerId}) Socket: ${socketId}`);

    // Remove from map
    this.connectedWS.delete(socketId);

    // Notify all remaining players
    this.broadcast({ type: "player_left", playerId: player.playerId });
  }

  /**
   * Handle WebSocket disconnection
   */
  handleDisconnect(ws: ElysiaWS): void {
    // Use socket ID for lookup (stable identifier!)
    this.leave(ws.id);
  }

  /**
   * Get list of all players in lobby (without WebSocket references)
   */
  private getPlayersList() {
    return Array.from(this.connectedWS.values()).map(({ player }) => ({
      playerId: player.playerId,
      displayName: player.displayName,
      joinedAt: player.joinedAt,
    }));
  }

  /**
   * Send message to specific socket
   * Elysia WebSocket handles JSON serialization automatically for typed messages
   */
  private sendToSocket(socketId: string, message: OutgoingMessage): void {
    const connected = this.connectedWS.get(socketId);
    if (connected?.ws.readyState === 1) {
      connected.ws.send(message);
    }
  }

  /**
   * Send message to specific player (by player ID)
   */
  private sendToPlayer(playerId: string, message: OutgoingMessage): void {
    // Find socket by player ID
    for (const { player, ws } of this.connectedWS.values()) {
      if (player.playerId === playerId && ws.readyState === 1) {
        ws.send(message);
        return;
      }
    }
  }

  /**
   * Broadcast message to all players
   * Elysia WebSocket handles JSON serialization automatically for typed messages
   */
  private broadcast(message: OutgoingMessage): void {
    this.connectedWS.forEach(({ ws }) => {
      if (ws.readyState === 1) {
        ws.send(message);
      }
    });
  }

  /**
   * Broadcast message to all sockets except one
   * Elysia WebSocket handles JSON serialization automatically for typed messages
   */
  private broadcastExceptSocket(
    excludeSocketId: string,
    message: OutgoingMessage,
  ): void {
    this.connectedWS.forEach(({ ws }, socketId) => {
      if (socketId !== excludeSocketId && ws.readyState === 1) {
        ws.send(message);
      }
    });
  }

  /**
   * Broadcast message to all players except one (by player ID)
   */
  private broadcastExcept(
    excludePlayerId: string,
    message: OutgoingMessage,
  ): void {
    this.connectedWS.forEach(({ player, ws }) => {
      if (player.playerId !== excludePlayerId && ws.readyState === 1) {
        ws.send(message);
      }
    });
  }

  /**
   * Get current player count
   */
  getPlayerCount(): number {
    return this.connectedWS.size;
  }

  /**
   * Check if player is in lobby
   */
  hasPlayer(playerId: string): boolean {
    return this.getPlayerByPlayerId(playerId) !== null;
  }

  /**
   * Get player by player ID
   */
  private getPlayerByPlayerId(playerId: string): LobbyPlayer | null {
    for (const { player } of this.connectedWS.values()) {
      if (player.playerId === playerId) return player;
    }
    return null;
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
   * Send challenge from one socket to another (by target player ID)
   */
  sendChallenge(
    challengerSocketId: string,
    challengerId: string,
    challengerName: string,
    targetPlayerId: string,
    targetName: string,
  ): boolean {
    const target = this.getPlayerByPlayerId(targetPlayerId);
    if (!target) {
      console.warn(
        `Cannot send challenge: target player ${targetPlayerId} not found`,
      );
      return false;
    }

    console.log(`🎯 ${challengerName} challenged ${targetName}`);

    // Send to target player with challenger's socket ID for direct response
    this.sendToPlayer(targetPlayerId, {
      type: "challenge_received",
      challengerSocketId, // Target can respond directly!
      challengerId,
      challengerName,
      targetId: targetPlayerId,
    });

    return true;
  }

  /**
   * Handle challenge response (accept/decline) - using socket IDs for routing!
   * In new flow: acceptance doesn't create battle, just confirms acceptance
   * Challenger (Player 1) will create room via HTTP and notify via WebSocket
   */
  handleChallengeResponse(
    responderSocketId: string,
    challengerSocketId: string,
    targetId: string,
    targetName: string,
    accepted: boolean,
  ): void {
    const challenger = this.connectedWS.get(challengerSocketId);
    const responder = this.connectedWS.get(responderSocketId);

    if (!challenger || !responder) {
      console.warn(
        `Cannot send response: socket not found (challenger: ${!!challenger}, responder: ${!!responder})`,
      );
      return;
    }

    if (accepted) {
      console.log(`✅ ${targetName} accepted challenge from ${challenger.player.playerId}`);
      console.log(`   Waiting for challenger to create battle room...`);

      // Store match data for reference
      const matchData: ActiveMatch = {
        player1Id: challenger.player.playerId,
        player1Name: challenger.player.displayName,
        player2Id: responder.player.playerId,
        player2Name: targetName,
        startedAt: Date.now(),
      };

      this.createMatch(matchData);

      // Notify challenger directly using socket ID (O(1)!)
      this.sendToSocket(challengerSocketId, {
        type: "challenge_accepted",
        challengerId: challenger.player.playerId,
        challengedId: responder.player.playerId,
      });

      // Target (P2) will receive room_ready after challenger creates room
      console.log(`   P2 (${targetName}) waiting for room creation...`);
    } else {
      console.log(`❌ ${targetName} declined challenge from ${challenger.player.playerId}`);

      // Notify challenger directly using socket ID (O(1)!)
      this.sendToSocket(challengerSocketId, {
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
 * Now using socket IDs for O(1) routing!
 */
export function handleLobbyMessage(ws: ElysiaWS, message: LobbyMessage): void {
  const [, error] = tryErrorSync(() => {
    switch (message.type) {
      case "join":
        // Server assigns socket ID from ws.id
        lobbyPresence.join(ws.id, message.playerId, message.displayName, ws);
        break;

      case "leave":
        // Use socket ID for direct lookup (O(1))
        lobbyPresence.leave(message.socketId);
        break;

      case "ping":
        ws.send({ type: "pong" });
        break;

      case "challenge":
        // Client sends socket ID + target player ID
        lobbyPresence.sendChallenge(
          message.socketId,
          message.challengerId,
          message.challengerName,
          message.targetPlayerId,
          message.targetName,
        );
        break;

      case "challenge_response":
        // Client sends both socket IDs for direct routing (O(1))
        lobbyPresence.handleChallengeResponse(
          message.socketId,
          message.challengerSocketId,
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
