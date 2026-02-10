import { Eden } from "@react-app/lib/api";
import { EventBus } from "./EventBus";
import { TurnSelectionOption } from "@game/types";
import type {
  BattleMessagePayload,
  WSSubscribePayload,
  PreBattleDataMessage,
  TurnSelectionPromptMessage,
  TurnOrderResultMessage,
  BattleStartMessage,
  GameStateInitMessage,
  CardDrawnMessage,
  MulliganPromptMessage,
  CardDiscardedMessage,
  SelectActiveDigimonMessage,
  OpponentSelectingDigimonMessage,
  SetDigimonMessage,
  CardMovedMessage,
  SelectDPPromptMessage,
  DPSelectionWaitingMessage,
  DPCardPlacedMessage,
  DigivolveOptionPromptMessage,
  DigivolveOptionWaitingMessage,
  SupportCardPlacedMessage,
  SupportCardNotApplicableMessage,
  SelectDigivolveDigimonPromptMessage,
  DigivolveDigimonWaitingMessage,
  DigimonDigivolvedMessage,
  DigivolvePhaseCompleteMessage,
  TurnSwitchNotificationMessage,
  TurnSwitchMessage,
} from "@plugins/websocketBattle";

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
  onSelectActiveDigimon?: (data: SelectActiveDigimonMessage) => void;
  onOpponentSelectingDigimon?: (data: OpponentSelectingDigimonMessage) => void;
  onSetDigimon?: (data: SetDigimonMessage) => void;
  onCardMoved?: (data: CardMovedMessage) => void;
  onOpponentLeft?: (message: string) => void;
  onError?: (message: string) => void;
  onPong?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  onConnectionError?: (error: Error) => void;
  // Digivolve Phase handlers
  onSelectDPPrompt?: (data: SelectDPPromptMessage) => void;
  onDPSelectionWaiting?: (data: DPSelectionWaitingMessage) => void;
  onDPCardPlaced?: (data: DPCardPlacedMessage) => void;
  onDigivolveOptionPrompt?: (data: DigivolveOptionPromptMessage) => void;
  onDigivolveOptionWaiting?: (data: DigivolveOptionWaitingMessage) => void;
  onSupportCardPlaced?: (data: SupportCardPlacedMessage) => void;
  onSupportCardNotApplicable?: (data: SupportCardNotApplicableMessage) => void;
  onSelectDigivolveDigimonPrompt?: (
    data: SelectDigivolveDigimonPromptMessage,
  ) => void;
  onDigivolveDigimonWaiting?: (data: DigivolveDigimonWaitingMessage) => void;
  onDigimonDigivolved?: (data: DigimonDigivolvedMessage) => void;
  onDigivolvePhaseComplete?: (data: DigivolvePhaseCompleteMessage) => void;
  onTurnSwitchNotification?: (data: TurnSwitchNotificationMessage) => void;
  onTurnSwitch?: (data: TurnSwitchMessage) => void;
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

    // Connect using Eden Treaty WebSocket (fully typed!)
    const battle = Eden.ws.battle.subscribe({});
    this.ws = battle;

    // Handle incoming messages (fully typed with autocomplete!)
    battle.subscribe((msg) => {
      // Extract data from MessageEvent wrapper
      const { data: message } = msg;

      switch (message.type) {
        case "connected":
          this.isConnected = true;
          this.socketId = message.socketId; // Store socket ID from server

          // Now that we have socket ID, send player_ready
          if (this.playerId && this.roomId && this.socketId) {
            this.send({
              type: "player_ready",
              socketId: this.socketId,
              playerId: this.playerId,
              roomId: this.roomId,
            });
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
          this.handlers.onGameStateInit?.(message);
          break;

        case "card_drawn":
          this.handlers.onCardDrawn?.(message);
          break;

        case "mulligan_prompt":
          this.handlers.onMulliganPrompt?.(message);
          break;

        case "card_discarded":
          this.handlers.onCardDiscarded?.(message);
          break;

        case "select_active_digimon":
          this.handlers.onSelectActiveDigimon?.(message);
          break;

        case "opponent_selecting_digimon":
          this.handlers.onOpponentSelectingDigimon?.(message);
          break;

        case "set_digimon":
          this.handlers.onSetDigimon?.(message);
          break;

        case "card_moved":
          this.handlers.onCardMoved?.(message);
          break;

        case "opponent_left":
          this.handlers.onOpponentLeft?.(message.message);
          // Emit event to EventBus for React to handle navigation
          EventBus.emit("battle:opponent-left", { message: message.message });
          break;

        case "error":
          this.handlers.onError?.(message.message);
          // Emit error event to EventBus
          EventBus.emit("battle:error", { message: message.message });
          break;

        // Digivolve Phase messages
        case "select_dp_prompt":
          this.handlers.onSelectDPPrompt?.(message);
          break;

        case "dp_selection_waiting":
          this.handlers.onDPSelectionWaiting?.(message);
          break;

        case "dp_card_placed":
          console.log("[WebSocket] Received dp_card_placed message:", message);
          this.handlers.onDPCardPlaced?.(message);
          break;

        case "digivolve_option_prompt":
          this.handlers.onDigivolveOptionPrompt?.(message);
          break;

        case "digivolve_option_waiting":
          this.handlers.onDigivolveOptionWaiting?.(message);
          break;

        case "support_card_placed":
          this.handlers.onSupportCardPlaced?.(message);
          break;

        case "support_card_not_applicable":
          this.handlers.onSupportCardNotApplicable?.(message);
          break;

        case "select_digivolve_digimon_prompt":
          this.handlers.onSelectDigivolveDigimonPrompt?.(message);
          break;

        case "digivolve_digimon_waiting":
          this.handlers.onDigivolveDigimonWaiting?.(message);
          break;

        case "digimon_digivolved":
          this.handlers.onDigimonDigivolved?.(message);
          break;

        case "digivolve_phase_complete":
          this.handlers.onDigivolvePhaseComplete?.(message);
          break;

        case "turn_switch_notification":
          this.handlers.onTurnSwitchNotification?.(message);
          break;

        case "turn_switch":
          this.handlers.onTurnSwitch?.(message);
          break;

        default:
          console.warn("Unknown battle message type:", message);
      }
    });

    // Handle connection open
    battle.on("open", () => {
      this.handlers.onOpen?.();

      // Send connect message with player ID and room ID
      if (this.playerId && this.roomId) {
        this.send({
          type: "connect",
          playerId: this.playerId,
          roomId: this.roomId,
        });
      }
    });

    // Handle connection errors
    battle.on("error", (error) => {
      console.error("❌ BattleWebSocket: Error:", error);
      this.isConnected = false;
      // WebSocket error events provide Event objects, convert to Error
      const err =
        error instanceof Error
          ? error
          : new Error(`WebSocket error: ${error.type || "Unknown"}`);
      this.handlers.onConnectionError?.(err);
    });

    // Handle connection close
    battle.on("close", () => {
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

    this.ws.send(message);
  }

  /**
   * Send turn selection
   */
  selectTurnOrder(option: TurnSelectionOption): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send turn selection: missing socketId, playerId, or roomId",
      );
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
      console.error(
        "Cannot send in_battle_ready: missing socketId, playerId, or roomId",
      );
      return;
    }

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
      console.error(
        "Cannot send mulligan_response: missing socketId, playerId, or roomId",
      );
      return;
    }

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
      console.error(
        "Cannot send active_digimon_selected: missing socketId, playerId, or roomId",
      );
      return;
    }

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
      console.error(
        "Cannot send preparation_response: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "preparation_response",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      endPreparation: endPreparation,
    });
  }

  /**
   * Send DP card selection
   */
  sendDPCardSelection(handSlot: number): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send DP card selection: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "dp_card_selected",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      handSlot: handSlot,
    });
  }

  /**
   * Send DP selection skip
   */
  sendDPSelectionSkip(): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send DP selection skip: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "dp_selection_skip",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
    });
  }

  /**
   * Send digivolve option selection
   */
  sendDigivolveOptionSelection(handSlot: number): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send digivolve option selection: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "digivolve_option_selected",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      handSlot: handSlot,
    });
  }

  /**
   * Send digivolve option skip
   */
  sendDigivolveOptionSkip(): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send digivolve option skip: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "digivolve_option_skip",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
    });
  }

  /**
   * Send digivolve digimon selection
   */
  sendDigivolveDigimonSelection(handSlot: number, activeSlot: number): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send digivolve digimon selection: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "digivolve_digimon_selected",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
      handSlot: handSlot,
      activeSlot: activeSlot,
    });
  }

  /**
   * Send digivolve digimon skip
   */
  sendDigivolveDigimonSkip(): void {
    if (!this.socketId || !this.playerId || !this.roomId) {
      console.error(
        "Cannot send digivolve digimon skip: missing socketId, playerId, or roomId",
      );
      return;
    }

    this.send({
      type: "digivolve_digimon_skip",
      socketId: this.socketId,
      playerId: this.playerId,
      roomId: this.roomId,
    });
  }

  /**
   * Disconnect and cleanup
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
      this.playerId = null;
    }
  }
}
