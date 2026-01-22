import { Elysia, t, type Static } from "elysia";
import {
  handleBattleMessage,
  handleBattleOpen,
  handleBattleDisconnect,
} from "../websocket/battleHandler";
import { treaty } from "@elysiajs/eden";

/**
 * WebSocket message schemas
 * TypeBox schemas for compile-time and runtime type safety
 */

// ============================================
// INCOMING MESSAGE SCHEMAS (Client → Server)
// ============================================

const incomingSchemas = {
  connect: t.Object({
    type: t.Literal("connect"),
    playerId: t.String(),
    roomId: t.String(),
  }),
  playerReady: t.Object({
    type: t.Literal("player_ready"),
    socketId: t.String(), // Socket ID for routing
    playerId: t.String(),
    roomId: t.String(),
  }),
  turnSelection: t.Object({
    type: t.Literal("turn_selection"),
    socketId: t.String(), // Socket ID for routing
    playerId: t.String(),
    roomId: t.String(),
    selectedOption: t.Union([t.Literal("Option A"), t.Literal("Option B")]),
  }),
  ping: t.Object({
    type: t.Literal("ping"),
  }),
  pong: t.Object({
    type: t.Literal("pong"),
  }),
} as const;

// Union of all incoming messages
const battleMessageSchema = t.Union([
  incomingSchemas.connect,
  incomingSchemas.playerReady,
  incomingSchemas.turnSelection,
  incomingSchemas.ping,
  incomingSchemas.pong,
]);

// ============================================
// OUTGOING MESSAGE SCHEMAS (Server → Client)
// ============================================

// Player info in battle (reusable schema)
const battlePlayerInfoSchema = t.Object({
  playerId: t.String(),
  displayName: t.String(),
  role: t.String(),
});

const outgoingSchemas = {
  connected: t.Object({
    type: t.Literal("connected"),
    socketId: t.String(), // Server informs client of their socket ID
    message: t.String(),
    battleId: t.String(),
  }),
  waitingForOpponent: t.Object({
    type: t.Literal("waiting_for_opponent"),
    message: t.String(),
  }),
  bothReady: t.Object({
    type: t.Literal("both_ready"),
    message: t.String(),
    roomId: t.String(),
  }),
  preBattleData: t.Object({
    type: t.Literal("pre_battle_data"),
    stage: t.String(),
    opponent: t.Object({
      player1: battlePlayerInfoSchema,
      player2: battlePlayerInfoSchema,
    }),
  }),
  turnSelectionPrompt: t.Object({
    type: t.Literal("turn_selection_prompt"),
    options: t.Array(
      t.Object({
        label: t.Union([t.Literal("Option A"), t.Literal("Option B")]),
        value: t.Union([t.Literal("first"), t.Literal("second")]),
      })
    ),
    timeoutSeconds: t.Number(),
    deadline: t.Number(),
  }),
  turnSelectionWaiting: t.Object({
    type: t.Literal("turn_selection_waiting"),
    message: t.String(),
  }),
  turnOrderResult: t.Object({
    type: t.Literal("turn_order_result"),
    player1TurnOrder: t.Optional(
      t.Union([t.Literal("first"), t.Literal("second")])
    ),
    player2TurnOrder: t.Optional(
      t.Union([t.Literal("first"), t.Literal("second")])
    ),
    firstPlayer: t.String(),
  }),
  battleStart: t.Object({
    type: t.Literal("battle_start"),
    player1TurnOrder: t.Optional(
      t.Union([t.Literal("first"), t.Literal("second")])
    ),
    player2TurnOrder: t.Optional(
      t.Union([t.Literal("first"), t.Literal("second")])
    ),
    firstPlayer: t.String(),
  }),
  opponentLeft: t.Object({
    type: t.Literal("opponent_left"),
    message: t.String(),
  }),
  error: t.Object({
    type: t.Literal("error"),
    message: t.String(),
  }),
  ping: t.Object({
    type: t.Literal("ping"),
  }),
  pong: t.Object({
    type: t.Literal("pong"),
  }),
} as const;

// Union of all outgoing messages
const outgoingMessageSchema = t.Union([
  outgoingSchemas.connected,
  outgoingSchemas.waitingForOpponent,
  outgoingSchemas.bothReady,
  outgoingSchemas.preBattleData,
  outgoingSchemas.turnSelectionPrompt,
  outgoingSchemas.turnSelectionWaiting,
  outgoingSchemas.turnOrderResult,
  outgoingSchemas.battleStart,
  outgoingSchemas.opponentLeft,
  outgoingSchemas.error,
  outgoingSchemas.ping,
  outgoingSchemas.pong,
]);

/**
 * WebSocket plugin for battle arena
 * Handles real-time battle communication
 */
export const websocketBattle = new Elysia({ name: "websocket-battle" }).ws(
  "/ws/battle",
  {
    body: battleMessageSchema, // Incoming messages (Client → Server)
    response: outgoingMessageSchema, // Outgoing messages (Server → Client)
    open(ws) {
      handleBattleOpen(ws);
    },
    message(ws, message) {
      handleBattleMessage(ws, message);
    },
    close(ws) {
      handleBattleDisconnect(ws);
    },
  }
);

// ============================================
// EXPORTS
// ============================================

// Export schema dictionaries
export { incomingSchemas, outgoingSchemas };

// Export inferred types from schemas (single source of truth!)
export type BattleMessagePayload = Static<typeof battleMessageSchema>;
export type OutgoingMessagePayload = Static<typeof outgoingMessageSchema>;

// Export battle player info type (used in multiple places)
export type BattlePlayerInfo = Static<typeof battlePlayerInfoSchema>;

// Specific message types extracted from unions using TypeScript Extract
export type ConnectMessage = Extract<BattleMessagePayload, { type: "connect" }>;
export type PlayerReadyMessage = Extract<
  BattleMessagePayload,
  { type: "player_ready" }
>;
export type ConnectedMessage = Extract<
  OutgoingMessagePayload,
  { type: "connected" }
>;
export type WaitingForOpponentMessage = Extract<
  OutgoingMessagePayload,
  { type: "waiting_for_opponent" }
>;
export type BothReadyMessage = Extract<
  OutgoingMessagePayload,
  { type: "both_ready" }
>;
export type PreBattleDataMessage = Extract<
  OutgoingMessagePayload,
  { type: "pre_battle_data" }
>;
export type TurnSelectionPromptMessage = Extract<
  OutgoingMessagePayload,
  { type: "turn_selection_prompt" }
>;
export type TurnSelectionWaitingMessage = Extract<
  OutgoingMessagePayload,
  { type: "turn_selection_waiting" }
>;
export type TurnOrderResultMessage = Extract<
  OutgoingMessagePayload,
  { type: "turn_order_result" }
>;
export type BattleStartMessage = Extract<
  OutgoingMessagePayload,
  { type: "battle_start" }
>;
export type OpponentLeftMessage = Extract<
  OutgoingMessagePayload,
  { type: "opponent_left" }
>;
export type ErrorMessage = Extract<OutgoingMessagePayload, { type: "error" }>;
export type PongMessage = Extract<OutgoingMessagePayload, { type: "pong" }>;

// Treaty client type for WebSocket subscription
const apiWS = treaty<typeof websocketBattle>("localhost:3000");
const apiSubscribe = apiWS.ws.battle.subscribe();

export type WSSubscribePayload = typeof apiSubscribe;
