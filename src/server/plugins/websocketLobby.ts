import { Elysia, t, type Static } from "elysia";
import { handleLobbyMessage, lobbyPresence } from "../websocket/lobbyPresence";
import { treaty } from "@elysiajs/eden";
import type { IntersectIfObjectSchema, UnwrapRoute } from "elysia/types";
import type { T } from "node_modules/@elysiajs/eden/dist/types-BdHMTa_C.d.mts";

/**
 * WebSocket message schemas
 * TypeBox schemas for compile-time and runtime type safety
 */

// ============================================
// INCOMING MESSAGE SCHEMAS (Client → Server)
// ============================================

const incomingSchemas = {
  join: t.Object({
    type: t.Literal("join"),
    // No socketId - server assigns from ws.id on first connect
    playerId: t.String(),
    displayName: t.String(),
  }),
  leave: t.Object({
    type: t.Literal("leave"),
    socketId: t.String(),
  }),
  ping: t.Object({
    type: t.Literal("ping"),
    socketId: t.String(),
  }),
  challenge: t.Object({
    type: t.Literal("challenge"),
    socketId: t.String(), // Challenger's socket ID (for routing)
    challengerId: t.String(), // Challenger's player ID (for display)
    challengerName: t.String(),
    targetPlayerId: t.String(), // Target by player ID (client doesn't know their socket)
    targetName: t.String(),
  }),
  challengeResponse: t.Object({
    type: t.Literal("challenge_response"),
    socketId: t.String(), // Responder's socket ID
    challengerSocketId: t.String(), // Challenger's socket ID (direct routing!)
    targetId: t.String(), // Responder's player ID (for display)
    targetName: t.String(),
    accepted: t.Boolean(),
  }),
  notifyRoomReady: t.Object({
    type: t.Literal("notify_room_ready"),
    socketId: t.String(), // Sender's socket ID
    roomId: t.String(),
    challengerId: t.String(),
    challengedId: t.String(),
  }),
} as const;

// Union of all incoming messages
const lobbyMessageSchema = t.Union([
  incomingSchemas.join,
  incomingSchemas.leave,
  incomingSchemas.ping,
  incomingSchemas.challenge,
  incomingSchemas.challengeResponse,
  incomingSchemas.notifyRoomReady,
]);

// ============================================
// OUTGOING MESSAGE SCHEMAS (Server → Client)
// ============================================

// Player info object (used in multiple messages)
const playerInfoSchema = t.Object({
  playerId: t.String(),
  displayName: t.String(),
  joinedAt: t.Number(),
});

const outgoingSchemas = {
  connected: t.Object({
    type: t.Literal("connected"),
    socketId: t.String(), // Client learns its socket ID
    playerId: t.String(),
    displayName: t.String(),
  }),
  playersList: t.Object({
    type: t.Literal("players_list"),
    players: t.Array(playerInfoSchema),
  }),
  playerJoined: t.Object({
    type: t.Literal("player_joined"),
    player: playerInfoSchema,
  }),
  playerLeft: t.Object({
    type: t.Literal("player_left"),
    playerId: t.String(),
  }),
  challengeReceived: t.Object({
    type: t.Literal("challenge_received"),
    challengerSocketId: t.String(), // Store this for response!
    challengerId: t.String(),
    challengerName: t.String(),
    targetId: t.String(),
  }),
  challengeAccepted: t.Object({
    type: t.Literal("challenge_accepted"),
    challengerId: t.String(),
    challengedId: t.String(),
  }),
  roomReady: t.Object({
    type: t.Literal("room_ready"),
    roomId: t.String(),
    challengerId: t.String(),
    challengedId: t.String(),
  }),
  challengeDeclined: t.Object({
    type: t.Literal("challenge_declined"),
    targetId: t.String(),
    targetName: t.String(),
  }),
  pong: t.Object({
    type: t.Literal("pong"),
  }),
} as const;

// Union of all outgoing messages
const outgoingMessageSchema = t.Union([
  outgoingSchemas.connected,
  outgoingSchemas.playersList,
  outgoingSchemas.playerJoined,
  outgoingSchemas.playerLeft,
  outgoingSchemas.challengeReceived,
  outgoingSchemas.challengeAccepted,
  outgoingSchemas.roomReady,
  outgoingSchemas.challengeDeclined,
  outgoingSchemas.pong,
]);

/**
 * WebSocket plugin for battle lobby
 * Handles real-time player presence and challenge system
 */
export const websocketLobbyPlugin = new Elysia({
  name: "websocket-lobby",
}).ws("/ws/lobby", {
  body: lobbyMessageSchema, // Incoming messages (Client → Server)
  response: outgoingMessageSchema, // Outgoing messages (Server → Client)
  message(ws, message) {
    handleLobbyMessage(ws, message);
  },
  close(ws) {
    // Remove player when connection closes
    lobbyPresence.handleDisconnect(ws);
  },
});

// ============================================
// EXPORTS
// ============================================

// Export schema dictionaries
export { incomingSchemas, outgoingSchemas };

// Export inferred types from schemas (single source of truth!)
export type LobbyMessagePayload = Static<typeof lobbyMessageSchema>;
export type OutgoingMessagePayload = Static<typeof outgoingMessageSchema>;

// Export player info type (used in multiple places)
export type PlayerInfo = Static<typeof playerInfoSchema>;

// Specific message types extracted from unions using TypeScript Extract
export type PlayersListMessage = Extract<
  OutgoingMessagePayload,
  { type: "players_list" }
>;
export type PlayerJoinedMessage = Extract<
  OutgoingMessagePayload,
  { type: "player_joined" }
>;
export type PlayerLeftMessage = Extract<
  OutgoingMessagePayload,
  { type: "player_left" }
>;
export type ChallengeReceivedMessage = Extract<
  OutgoingMessagePayload,
  { type: "challenge_received" }
>;
export type ChallengeAcceptedMessage = Extract<
  OutgoingMessagePayload,
  { type: "challenge_accepted" }
>;
export type RoomReadyMessage = Extract<
  OutgoingMessagePayload,
  { type: "room_ready" }
>;
export type ChallengeDeclinedMessage = Extract<
  OutgoingMessagePayload,
  { type: "challenge_declined" }
>;
export type PongMessage = Extract<OutgoingMessagePayload, { type: "pong" }>;

// Treaty client type for WebSocket subscription
const apiWS = treaty<typeof websocketLobbyPlugin>("localhost:3000");
const apiSubscribe = apiWS.ws.lobby.subscribe();

export type WSSubscribePayload = typeof apiSubscribe;
