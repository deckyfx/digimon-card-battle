import { Elysia, t, type Static } from "elysia";
import {
  handleBattleMessage,
  handleBattleOpen,
  handleBattleDisconnect,
} from "../websocket/battleHandler";
import { treaty } from "@elysiajs/eden";
import { dbModel } from "@src/db/model";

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
  inBattleReady: t.Object({
    type: t.Literal("in_battle_ready"),
    socketId: t.String(),
    playerId: t.String(),
    roomId: t.String(),
  }),
  mulliganResponse: t.Object({
    type: t.Literal("mulligan_response"),
    socketId: t.String(),
    playerId: t.String(),
    roomId: t.String(),
    choice: t.Union([t.Literal("keep"), t.Literal("redraw")]),
  }),
  activeDigimonSelected: t.Object({
    type: t.Literal("active_digimon_selected"),
    socketId: t.String(),
    playerId: t.String(),
    roomId: t.String(),
    handSlot: t.Number(), // 1-4 (1-indexed)
  }),
  preparationResponse: t.Object({
    type: t.Literal("preparation_response"),
    socketId: t.String(),
    playerId: t.String(),
    roomId: t.String(),
    endPreparation: t.Boolean(), // true = yes (proceed), false = no (retry)
  })
} as const;

// Union of all incoming messages
const battleMessageSchema = t.Union([
  incomingSchemas.connect,
  incomingSchemas.playerReady,
  incomingSchemas.turnSelection,
  incomingSchemas.inBattleReady,
  incomingSchemas.mulliganResponse,
  incomingSchemas.activeDigimonSelected,
  incomingSchemas.preparationResponse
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

// CardOwner schema
const cardOwnerSchema = t.Union([t.Literal("me"), t.Literal("opponent")]);

// CardPosition schema
const cardPositionSchema = t.Union([
  t.Literal("deck"),
  t.Literal("trash"),
  t.Literal("hand-0"),
  t.Literal("hand-1"),
  t.Literal("hand-2"),
  t.Literal("hand-3"),
  t.Literal("active-0"),
  t.Literal("active-1"),
  t.Literal("active-2"),
  t.Literal("dp-0"),
  t.Literal("dp-1"),
  t.Literal("dp-2"),
  t.Literal("dp-3"),
  t.Literal("dp-4"),
  t.Literal("dp-5"),
  t.Literal("dp-6"),
  t.Literal("dp-7"),
  t.Literal("support"),
]);

// InBattleCard schema (MasterCard with battle-specific fields)
const inBattleCardSchema = t.Object({
  ...dbModel.select.masterCards,
  uniqueId: t.String(), // Format: ${cardNumber}_${playerKey}_${index}
  position: cardPositionSchema, // Current position in battle
  owner: cardOwnerSchema, // Who owns this card
  isDigimon: t.Boolean(), // Computed: type !== "option"
  isOption: t.Boolean(), // Computed: type === "option"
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
  inBattleWaiting: t.Object({
    type: t.Literal("in_battle_waiting"),
    message: t.String(),
  }),
  gameStateInit: t.Object({
    type: t.Literal("game_state_init"),
    player1Id: t.String(),
    player1Cards: t.Array(inBattleCardSchema),
    player2Id: t.String(),
    player2Cards: t.Array(inBattleCardSchema),
  }),
  cardDrawn: t.Object({
    type: t.Literal("card_drawn"),
    playerId: t.String(),
    cardUniqueId: t.String(),
    handSlot: t.Number(),
  }),
  mulliganPrompt: t.Object({
    type: t.Literal("mulligan_prompt"),
    question: t.String(),
    buttons: t.Array(t.String()), // ["Redraw", "Keep"]
  }),
  cardDiscarded: t.Object({
    type: t.Literal("card_discarded"),
    playerId: t.String(),
    cardUniqueId: t.String(),
    handSlot: t.Number(),
  }),
  selectActiveDigimon: t.Object({
    type: t.Literal("select_active_digimon"),
    selectableHandSlots: t.Array(t.Number()), // Array of slots (1-4)
  }),
  opponentSelectingDigimon: t.Object({
    type: t.Literal("opponent_selecting_digimon"),
    opponentName: t.String(),
  }),
  setDigimon: t.Object({
    type: t.Literal("set_digimon"),
    handPosition: t.Number(), // Original hand slot (1-4)
    cardUniqueId: t.String(),
    cardData: inBattleCardSchema, // Card with penalties applied
    penaltyFlag: t.Union([t.Literal("half"), t.Literal("quarter"), t.Null()]),
  }),
  cardMoved: t.Object({
    type: t.Literal("card_moved"),
    playerId: t.String(),
    cardUniqueId: t.String(),
    fromPosition: cardPositionSchema, // e.g., "hand-0", "active-0"
    toPosition: cardPositionSchema, // e.g., "hand-1", "active-0"
  }),
  opponentLeft: t.Object({
    type: t.Literal("opponent_left"),
    message: t.String(),
  }),
  error: t.Object({
    type: t.Literal("error"),
    message: t.String(),
  })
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
  outgoingSchemas.inBattleWaiting,
  outgoingSchemas.gameStateInit,
  outgoingSchemas.cardDrawn,
  outgoingSchemas.mulliganPrompt,
  outgoingSchemas.cardDiscarded,
  outgoingSchemas.selectActiveDigimon,
  outgoingSchemas.opponentSelectingDigimon,
  outgoingSchemas.setDigimon,
  outgoingSchemas.cardMoved,
  outgoingSchemas.opponentLeft,
  outgoingSchemas.error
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
export type GameStateInitMessage = Extract<
  OutgoingMessagePayload,
  { type: "game_state_init" }
>;
export type CardDrawnMessage = Extract<
  OutgoingMessagePayload,
  { type: "card_drawn" }
>;
export type MulliganPromptMessage = Extract<
  OutgoingMessagePayload,
  { type: "mulligan_prompt" }
>;
export type CardDiscardedMessage = Extract<
  OutgoingMessagePayload,
  { type: "card_discarded" }
>;
export type SelectActiveDigimonMessage = Extract<
  OutgoingMessagePayload,
  { type: "select_active_digimon" }
>;
export type OpponentSelectingDigimonMessage = Extract<
  OutgoingMessagePayload,
  { type: "opponent_selecting_digimon" }
>;
export type SetDigimonMessage = Extract<
  OutgoingMessagePayload,
  { type: "set_digimon" }
>;
export type CardMovedMessage = Extract<
  OutgoingMessagePayload,
  { type: "card_moved" }
>;
export type OpponentLeftMessage = Extract<
  OutgoingMessagePayload,
  { type: "opponent_left" }
>;
export type ErrorMessage = Extract<OutgoingMessagePayload, { type: "error" }>;

// Treaty client type for WebSocket subscription
const apiWS = treaty<typeof websocketBattle>("localhost:3000");
const apiSubscribe = apiWS.ws.battle.subscribe();

export type WSSubscribePayload = typeof apiSubscribe;
