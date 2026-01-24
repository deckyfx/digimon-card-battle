import { Eden } from "@react-app/lib/api";
import { EventBus } from "./EventBus";
import type {
  BattleMessagePayload,
  WSSubscribePayload,
  PreBattleDataMessage,
  TurnSelectionPromptMessage,
  TurnOrderResultMessage,
  BattleStartMessage,
  GameStateInitMessage,
  CardDrawnMessage,
} from "@plugins/websocketBattle";

// Import mulligan prompt and card discarded message types
type MulliganPromptMessage = Extract<
  import("@plugins/websocketBattle").OutgoingMessagePayload,
  { type: "mulligan_prompt" }
>;
type CardDiscardedMessage = Extract<
  import("@plugins/websocketBattle").OutgoingMessagePayload,
  { type: "card_discarded" }
>;
type SetDigimonMessage = Extract<
  import("@plugins/websocketBattle").OutgoingMessagePayload,
  { type: "set_digimon" }
>;
type CardMovedMessage = Extract<
  import("@plugins/websocketBattle").OutgoingMessagePayload,
  { type: "card_moved" }
>;

/**
 * Battle WebSocket event handlers
 * Uses inferred types from server-side schemas (single source of truth!)
 */
export interface BattleWebSocketHandlers {
  onConnected?: (battleId: string, message: string) => void;
  onWaitingForOpponent?: (message: string) => void;
  onBothReady?: (roomId: string, message: string) => void;
  onPreBattleData?: (data: PreBattleDataMessage) => void;
  onTurnSelectionPrompt?: (data: TurnSelectionPromptMessage) => void;
  onTurnSelectionWaiting?: (message: string) => void;
  onTurnOrderResult?: (data: TurnOrderResultMessage) => void;
  onBattleStart?: (data: BattleStartMessage) => void;
  onInBattleWaiting?: (message: string) => void;
  onGameStateInit?: (data: GameStateInitMessage) => void;
  onCardDrawn?: (data: CardDrawnMessage) => void;
  onMulliganPrompt?: (data: MulliganPromptMessage) => void;
  onCardDiscarded?: (data: CardDiscardedMessage) => void;
  onSelectActiveDigimon?: (selectableHandSlots: number[]) => void;
  onOpponentSelectingDigimon?: (opponentName: string) => void;
  onSetDigimon?: (data: SetDigimonMessage) => void;
  onCardMoved?: (data: CardMovedMessage) => void;
  onOpponentLeft?: (message: string) => void;
  onError?: (message: string) => void;
  onPong?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  onConnectionError?: (error: Error) => void;
}

/**
 * BattleWebSocket class
 * Manages battle WebSocket connection using EdenTreaty
 */
export class BattleWebSocket {
  private ws: WSSubscribePayload | null = null;
  private handlers: BattleWebSocketHandlers;
  private socketId: string | null = null; // Socket ID from server
  private playerId: string | null = null;
  private roomId: string | null = null;
  private isConnected = false;

  constructor(handlers: BattleWebSocketHandlers) {
    this.handlers = handlers;
  }

  /**
   * Connect to battle WebSocket
   */
  connect(playerId: string, roomId: string): void {
    if (this.ws) {
      console.warn("BattleWebSocket: Already connected");
      return;
    }

    this.playerId = playerId;
    this.roomId = roomId;

    console.log("🔌 BattleWebSocket: Connecting...", { playerId, roomId });

    // Connect using Eden Treaty WebSocket (fully typed!)
    const battle = Eden.ws.battle.subscribe({});
    this.ws = battle;

    // Handle incoming messages (fully typed with autocomplete!)
    battle.subscribe((msg) => {
      // Extract data from MessageEvent wrapper
      const { data: message } = msg;

      console.log("BattleWebSocket received:", message);

      switch (message.type) {
        case "connected":
          this.isConnected = true;
          this.socketId = message.socketId; // Store socket ID from server
          console.log("✅ Socket ID assigned:", message.socketId);

          // Now that we have socket ID, send player_ready
          if (this.playerId && this.roomId && this.socketId) {
            this.send({
              type: "player_ready",
              socketId: this.socketId,
              playerId: this.playerId,
              roomId: this.roomId,
            });
            console.log("📤 Sent player_ready message");
          }

          this.handlers.onConnected?.(message.battleId, message.message);
          break;

        case "waiting_for_opponent":
          this.handlers.onWaitingForOpponent?.(message.message);
          break;

        case "both_ready":
          this.handlers.onBothReady?.(message.roomId, message.message);
          break;

        case "pre_battle_data":
          this.handlers.onPreBattleData?.(message);
          break;

        case "turn_selection_prompt":
          this.handlers.onTurnSelectionPrompt?.(message);
          break;

        case "turn_selection_waiting":
          this.handlers.onTurnSelectionWaiting?.(message.message);
          break;

        case "turn_order_result":
          this.handlers.onTurnOrderResult?.(message);
          break;

        case "battle_start":
          this.handlers.onBattleStart?.(message);
          break;

        case "in_battle_waiting":
          this.handlers.onInBattleWaiting?.(message.message);
          break;

        case "game_state_init":
          console.log("🎴 Received game_state_init with shuffled decks");
          this.handlers.onGameStateInit?.(message);
          break;

        case "card_drawn":
          console.log(`🃏 Card drawn: Player ${message.playerId}, Slot ${message.handSlot}`);
          this.handlers.onCardDrawn?.(message);
          break;

        case "mulligan_prompt":
          console.log(`❓ Mulligan prompt: ${message.question}`);
          this.handlers.onMulliganPrompt?.(message);
          break;

        case "card_discarded":
          console.log(`🗑️ Card discarded: Player ${message.playerId}, Card ${message.cardUniqueId}, Slot ${message.handSlot}`);
          this.handlers.onCardDiscarded?.(message);
          break;

        case "select_active_digimon":
          console.log(`🎯 Select Active Digimon prompt: slots ${message.selectableHandSlots.join(", ")}`);
          this.handlers.onSelectActiveDigimon?.(message.selectableHandSlots);
          break;

        case "opponent_selecting_digimon":
          console.log(`👀 ${message.opponentName} is selecting their active Digimon...`);
          this.handlers.onOpponentSelectingDigimon?.(message.opponentName);
          break;

        case "set_digimon":
          console.log(`📋 Set Digimon: ${message.cardData.name} from hand slot ${message.handPosition}`);
          console.log(`   Penalty: ${message.penaltyFlag || "none"}`);
          console.log(`   HP: ${message.cardData.hp}, DPR: ${message.cardData.dpr}, DPB: ${message.cardData.dpb}`);
          this.handlers.onSetDigimon?.(message);
          break;

        case "card_moved":
          console.log(`🔄 Card moved: ${message.playerId}`);
          console.log(`   Card: ${message.cardUniqueId}`);
          console.log(`   From: ${message.fromPosition} → To: ${message.toPosition}`);
          this.handlers.onCardMoved?.(message);
          break;

        case "opponent_left":
          this.handlers.onOpponentLeft?.(message.message);
          // Emit event to EventBus for React to handle navigation
          EventBus.emit('battle:opponent-left', { message: message.message });
          break;

        case "error":
          this.handlers.onError?.(message.message);
          // Emit error event to EventBus
          EventBus.emit('battle:error', { message: message.message });
          break;

        default:
          console.warn("Unknown battle message type:", message);
      }
    });

    // Handle connection open
    battle.on("open", () => {
      console.log("✅ BattleWebSocket: Connected");
      this.handlers.onOpen?.();

      // Send connect message with player ID and room ID
      if (this.playerId && this.roomId) {
        this.send({
          type: "connect",
          playerId: this.playerId,
          roomId: this.roomId,
        });

        console.log("📤 Sent connect message, waiting for socket ID...");
      }
    });

    // Handle connection errors
    battle.on("error", (error) => {
      console.error("❌ BattleWebSocket: Error:", error);
      this.isConnected = false;
      // WebSocket error events provide Event objects, convert to Error
      const err = error instanceof Error
        ? error
        : new Error(`WebSocket error: ${error.type || 'Unknown'}`);
      this.handlers.onConnectionError?.(err);
    });

    // Handle connection close
    battle.on("close", () => {
      console.log("🔌 BattleWebSocket: Disconnected");
      this.isConnected = false;
      this.handlers.onClose?.();
    });
  }

  /**
   * Send message to server (type-safe with inferred types)
   */
  send(message: BattleMessagePayload): void {
    if (!this.ws) {
      console.error("BattleWebSocket: Not connected");
      return;
    }

    console.log("BattleWebSocket sending:", message);
    this.ws.send(message);
  }

  /**
   * Send turn selection
   */
  selectTurnOrder(option: "Option A" | "Option B"): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error("Cannot send turn selection: missing socketId, playerId, or roomId");
      return;
    }

    this.send({
      type: "turn_selection",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      selectedOption: option,
    });
  }

  /**
   * Check if connected
   */
  isConnectionActive(): boolean {
    return this.isConnected;
  }

  /**
   * Get player ID
   */
  getPlayerId(): string | null {
    return this.playerId;
  }

  /**
   * Update handlers (allows scenes to register their own handlers)
   */
  updateHandlers(newHandlers: Partial<BattleWebSocketHandlers>): void {
    this.handlers = { ...this.handlers, ...newHandlers };
  }

  /**
   * Send in-battle ready signal to server
   */
  sendInBattleReady(): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error("Cannot send in_battle_ready: missing socketId, playerId, or roomId");
      return;
    }

    console.log("📤 Sending in_battle_ready signal to server");
    this.send({
      type: "in_battle_ready",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
    });
  }

  /**
   * Send mulligan response (keep or redraw)
   */
  sendMulliganResponse(choice: "keep" | "redraw"): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error("Cannot send mulligan_response: missing socketId, playerId, or roomId");
      return;
    }

    console.log(`📤 Sending mulligan_response: ${choice}`);
    this.send({
      type: "mulligan_response",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      choice: choice,
    });
  }

  /**
   * Send active digimon selection (hand slot 1-4)
   */
  sendActiveDigimonSelection(handSlot: number): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error("Cannot send active_digimon_selected: missing socketId, playerId, or roomId");
      return;
    }

    console.log(`📤 Sending active_digimon_selected: slot ${handSlot}`);
    this.send({
      type: "active_digimon_selected",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      handSlot: handSlot,
    });
  }

  /**
   * Send preparation phase confirmation response
   */
  sendPreparationResponse(endPreparation: boolean): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error("Cannot send preparation_response: missing socketId, playerId, or roomId");
      return;
    }

    console.log(`📤 Sending preparation_response: ${endPreparation ? "YES" : "NO"}`);
    this.send({
      type: "preparation_response",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      endPreparation: endPreparation,
    });
  }

  /**
   * Disconnect and cleanup
   */
  disconnect(): void {
    if (this.ws) {
      console.log("🔌 BattleWebSocket: Disconnecting...");
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
      this.playerId = null;
    }
  }
}
