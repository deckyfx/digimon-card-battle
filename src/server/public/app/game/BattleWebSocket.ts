import { Eden } from "@react-app/lib/api";
import type {
  BattleMessagePayload,
  WSSubscribePayload,
  PreBattleDataMessage,
  TurnSelectionPromptMessage,
  TurnOrderResultMessage,
  BattleStartMessage,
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
  onError?: (message: string) => void;
  onPong?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  onConnectionError?: (error: any) => void;
}

/**
 * BattleWebSocket class
 * Manages battle WebSocket connection using EdenTreaty
 */
export class BattleWebSocket {
  private ws: WSSubscribePayload | null = null;
  private handlers: BattleWebSocketHandlers;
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

        case "error":
          this.handlers.onError?.(message.message);
          break;

        case "ping":
          // Server sent ping, respond with pong
          this.send({ type: "pong" });
          break;

        case "pong":
          this.handlers.onPong?.();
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

        // Send player_ready immediately after connecting
        this.send({
          type: "player_ready",
          playerId: this.playerId,
          roomId: this.roomId,
        });

        console.log("📤 Sent connect and player_ready messages");
      }
    });

    // Handle connection errors
    battle.on("error", (error) => {
      console.error("❌ BattleWebSocket: Error:", error);
      this.isConnected = false;
      this.handlers.onConnectionError?.(error);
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
    if (!this.playerId || !this.roomId) {
      console.error("Cannot send turn selection: missing playerId or roomId");
      return;
    }

    this.send({
      type: "turn_selection",
      playerId: this.playerId,
      roomId: this.roomId,
      selectedOption: option,
    });
  }

  /**
   * Send ping
   */
  ping(): void {
    this.send({ type: "ping" });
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
