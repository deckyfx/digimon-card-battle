import { Elysia, t } from "elysia";
import { setupElysiaJWT } from "../utils/isAuthenticated";
import { isAuthenticated } from "../utils/isAuthenticated";

/**
 * Game Action Schema
 * Defines all possible game actions
 */
const gameActionSchema = t.Union([
  t.Object({
    type: t.Literal("join_room"),
    playerId: t.String(),
  }),
  t.Object({
    type: t.Literal("ready"),
  }),
  t.Object({
    type: t.Literal("draw_card"),
  }),
  t.Object({
    type: t.Literal("play_card"),
    cardId: t.String(),
    position: t.Number(),
  }),
  t.Object({
    type: t.Literal("attack"),
    attackerId: t.String(),
    defenderId: t.String(),
  }),
  t.Object({
    type: t.Literal("use_ability"),
    cardId: t.String(),
    targetId: t.Optional(t.String()),
  }),
  t.Object({
    type: t.Literal("end_turn"),
  }),
  t.Object({
    type: t.Literal("surrender"),
  }),
  t.Object({
    type: t.Literal("chat"),
    message: t.String(),
  }),
]);

/**
 * Game room manager
 * Manages active game rooms and player connections
 */
class GameRoomManager {
  private rooms = new Map<
    string,
    {
      players: Set<string>;
      state: any;
      createdAt: Date;
    }
  >();

  createRoom(roomId: string) {
    this.rooms.set(roomId, {
      players: new Set(),
      state: {
        phase: "waiting", // waiting, ready, playing, finished
        turn: 0,
        currentPlayer: null,
      },
      createdAt: new Date(),
    });
  }

  joinRoom(roomId: string, playerId: string) {
    const room = this.rooms.get(roomId);
    if (!room) {
      this.createRoom(roomId);
      return this.joinRoom(roomId, playerId);
    }

    if (room.players.size >= 2) {
      throw new Error("Room is full");
    }

    room.players.add(playerId);
    return room;
  }

  leaveRoom(roomId: string, playerId: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.players.delete(playerId);

    // Clean up empty rooms
    if (room.players.size === 0) {
      this.rooms.delete(roomId);
    }
  }

  getRoom(roomId: string) {
    return this.rooms.get(roomId);
  }

  updateRoomState(roomId: string, state: any) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.state = { ...room.state, ...state };
    }
  }
}

const roomManager = new GameRoomManager();

/**
 * WebSocket plugin for game battles
 * Handles real-time game communication
 */
export const gameWebSocketPlugin = new Elysia()
  .use(setupElysiaJWT)

  // WebSocket endpoint: /ws/game/:roomId?token=xxx
  .ws("/ws/game/:roomId", {
    // Schema validation for incoming messages
    body: gameActionSchema,

    // Schema for URL params
    params: t.Object({
      roomId: t.String(),
    }),

    // Schema for query params (auth token)
    query: t.Object({
      token: t.String(),
    }),

    /**
     * Called when client connects
     */
    async open(ws) {
      const { roomId } = ws.data.params;
      const { token } = ws.data.query;

      try {
        // Verify authentication
        const user = await isAuthenticated(ws.data.jwt, token);

        if (!user) {
          ws.send({
            type: "error",
            message: "Authentication failed",
          });
          ws.close();
          return;
        }

        // Store user in ws data
        ws.data.user = user;

        // Join room
        const room = roomManager.joinRoom(roomId, user.username);

        // Subscribe to room updates
        ws.subscribe(roomId);

        console.log(`Player ${user.username} joined room ${roomId}`);

        // Notify player they joined
        ws.send({
          type: "joined",
          roomId,
          playerId: user.username,
          playerCount: room.players.size,
        });

        // Broadcast to room that player joined
        ws.publish(roomId, {
          type: "player_joined",
          playerId: user.username,
          playerCount: room.players.size,
        });

        // Send current game state
        ws.send({
          type: "game_state",
          state: room.state,
        });

        // If room is full, notify ready to start
        if (room.players.size === 2) {
          ws.publish(roomId, {
            type: "ready_to_start",
            message: "Both players connected. Ready to start!",
          });
        }
      } catch (error: any) {
        ws.send({
          type: "error",
          message: error.message || "Failed to join room",
        });
        ws.close();
      }
    },

    /**
     * Called when client sends a message
     * Message is automatically validated against gameActionSchema
     */
    message(ws, message) {
      const { roomId } = ws.data.params;
      const user = ws.data.user;

      if (!user) {
        ws.send({ type: "error", message: "Not authenticated" });
        return;
      }

      console.log(`Action from ${user.username}:`, message);

      // Handle different action types
      switch (message.type) {
        case "join_room":
          // Already handled in open()
          break;

        case "ready":
          // Mark player as ready
          roomManager.updateRoomState(roomId, {
            [`${user.username}_ready`]: true,
          });

          // Broadcast ready status
          ws.publish(roomId, {
            type: "player_ready",
            playerId: user.username,
          });
          break;

        case "draw_card":
          // Validate it's player's turn
          const room = roomManager.getRoom(roomId);
          if (room?.state.currentPlayer !== user.username) {
            ws.send({
              type: "error",
              message: "Not your turn",
            });
            return;
          }

          // Process draw card logic
          // ... (call game logic service)

          // Broadcast action to room
          ws.publish(roomId, {
            type: "card_drawn",
            playerId: user.username,
          });
          break;

        case "play_card":
          // Validate turn and card ownership
          // Process play card logic
          // Broadcast to room
          ws.publish(roomId, {
            type: "card_played",
            playerId: user.username,
            cardId: message.cardId,
            position: message.position,
          });
          break;

        case "attack":
          // Process attack logic
          ws.publish(roomId, {
            type: "attack_performed",
            attackerId: message.attackerId,
            defenderId: message.defenderId,
            damage: 0, // Calculate damage
          });
          break;

        case "use_ability":
          // Process ability logic
          ws.publish(roomId, {
            type: "ability_used",
            cardId: message.cardId,
            targetId: message.targetId,
          });
          break;

        case "end_turn":
          // Switch turn
          roomManager.updateRoomState(roomId, {
            turn: (room?.state.turn || 0) + 1,
            currentPlayer: "opponent", // Toggle player
          });

          ws.publish(roomId, {
            type: "turn_ended",
            nextPlayer: "opponent",
          });
          break;

        case "surrender":
          ws.publish(roomId, {
            type: "game_over",
            winner: "opponent",
            reason: "surrender",
          });
          break;

        case "chat":
          // Broadcast chat message
          ws.publish(roomId, {
            type: "chat",
            playerId: user.username,
            message: message.message,
            timestamp: Date.now(),
          });
          break;

        default:
          ws.send({
            type: "error",
            message: "Unknown action type",
          });
      }
    },

    /**
     * Called when client disconnects
     */
    close(ws) {
      const { roomId } = ws.data.params;
      const user = ws.data.user;

      if (user) {
        console.log(`Player ${user.username} left room ${roomId}`);

        // Remove from room
        roomManager.leaveRoom(roomId, user.username);

        // Notify other players
        ws.publish(roomId, {
          type: "player_left",
          playerId: user.username,
        });

        // Unsubscribe from room
        ws.unsubscribe(roomId);
      }
    },

    /**
     * Called on error
     */
    error(ws, error) {
      console.error("WebSocket error:", error);
      ws.send({
        type: "error",
        message: "An error occurred",
      });
    },
  });

/**
 * Type extensions for WebSocket data
 */
declare module "elysia" {
  interface WSDataType {
    user?: {
      id: number;
      username: string;
    };
  }
}
