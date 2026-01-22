import type { ElysiaWS } from "elysia/ws";
import type { Player, PlayerDeck, PlayerPartner, MasterCard } from "@db/schema";
import { DeckStore } from "@dbstore/DeckStore";
import { PlayerPartnerStore } from "@dbstore/PlayerPartnerStore";
import { MasterCardStore } from "@dbstore/MasterCardStore";

/**
 * Battle game stages
 */
export enum BattleStage {
  PRE_BATTLE = "pre_battle",
  IN_BATTLE = "in_battle",
  POST_BATTLE = "post_battle",
}

/**
 * Player role in battle
 */
export enum PlayerRole {
  CHALLENGER = "challenger", // The player who initiated the challenge
  CHALLENGED = "challenged", // The player who received the challenge
}

/**
 * Turn order options for challenged player to choose from
 */
export interface TurnOrderOption {
  label: "Option A" | "Option B";
  value: "first" | "second";
}

/**
 * Battle player data with full deck and partner information
 */
export interface BattlePlayerData {
  playerId: string;
  displayName: string;
  role: PlayerRole;
  deck: {
    deckId: string;
    deckName: string;
    cards: MasterCard[]; // Full card data, not just IDs
  };
  partner: PlayerPartner;
  ws: ElysiaWS | null;
  connected: boolean;
  turnOrder?: "first" | "second"; // Assigned after turn selection
}

/**
 * Battle game state
 */
export interface BattleGameState {
  battleId: string;
  roomId: string; // Database room ID
  stage: BattleStage;
  player1: BattlePlayerData; // Challenger
  player2: BattlePlayerData; // Challenged
  turnOrderOptions: TurnOrderOption[]; // Randomized options for challenged player
  turnSelectionDeadline: number | null; // Timestamp when auto-select triggers
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
}

/**
 * Turn selection timeout in seconds
 * Client-side timer is 1000 seconds (debugging), server gives 2 extra seconds
 */
const TURN_SELECTION_TIMEOUT = 1002;

/**
 * BattleGame class
 * Manages a single battle instance through all three stages
 */
export class BattleGame {
  private state: BattleGameState;
  private turnSelectionTimer: NodeJS.Timeout | null = null;
  private pingInterval: NodeJS.Timeout | null = null;
  private preBattleStarted: boolean = false; // Guard to prevent starting pre-battle twice

  constructor(
    roomId: string,
    challengerId: string,
    challengerName: string,
    challengedId: string,
    challengedName: string,
  ) {
    // Generate unique battle ID
    const battleId = `battle_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Randomize turn order options (50/50 which option gets "first")
    const firstIsA = Math.random() < 0.5;
    const turnOrderOptions: TurnOrderOption[] = [
      { label: "Option A", value: firstIsA ? "first" : "second" },
      { label: "Option B", value: firstIsA ? "second" : "first" },
    ];

    this.state = {
      battleId,
      roomId,
      stage: BattleStage.PRE_BATTLE,
      player1: {
        playerId: challengerId,
        displayName: challengerName,
        role: PlayerRole.CHALLENGER,
        deck: { deckId: "", deckName: "", cards: [] },
        partner: {} as PlayerPartner,
        ws: null,
        connected: false,
      },
      player2: {
        playerId: challengedId,
        displayName: challengedName,
        role: PlayerRole.CHALLENGED,
        deck: { deckId: "", deckName: "", cards: [] },
        partner: {} as PlayerPartner,
        ws: null,
        connected: false,
      },
      turnOrderOptions,
      turnSelectionDeadline: null,
      createdAt: Date.now(),
      startedAt: null,
      endedAt: null,
    };

    console.log(`🎮 BattleGame created: ${battleId}`);
    console.log(
      `   Challenger (P1): ${challengerName} | Challenged (P2): ${challengedName}`,
    );
  }

  /**
   * Get battle ID
   */
  getBattleId(): string {
    return this.state.battleId;
  }

  /**
   * Get current battle stage
   */
  getStage(): BattleStage {
    return this.state.stage;
  }

  /**
   * Get full battle state (for debugging/admin)
   */
  getState(): BattleGameState {
    return { ...this.state };
  }

  /**
   * Connect a player's WebSocket to the battle
   */
  connectPlayer(playerId: string, ws: ElysiaWS): boolean {
    if (this.state.player1.playerId === playerId) {
      this.state.player1.ws = ws;
      this.state.player1.connected = true;
      console.log(`🔌 Player 1 (${this.state.player1.displayName}) connected`);
      this.checkBothPlayersConnected();
      return true;
    }

    if (this.state.player2.playerId === playerId) {
      this.state.player2.ws = ws;
      this.state.player2.connected = true;
      console.log(`🔌 Player 2 (${this.state.player2.displayName}) connected`);
      this.checkBothPlayersConnected();
      return true;
    }

    console.warn(`⚠️ Player ${playerId} not found in this battle`);
    return false;
  }

  /**
   * Disconnect a player's WebSocket
   */
  disconnectPlayer(playerId: string): void {
    if (this.state.player1.playerId === playerId) {
      this.state.player1.ws = null;
      this.state.player1.connected = false;
      console.log(`🔌 Player 1 (${this.state.player1.displayName}) disconnected`);
    }

    if (this.state.player2.playerId === playerId) {
      this.state.player2.ws = null;
      this.state.player2.connected = false;
      console.log(`🔌 Player 2 (${this.state.player2.displayName}) disconnected`);
    }
  }

  /**
   * Check if both players are connected and send ready notification
   */
  private async checkBothPlayersConnected(): Promise<void> {
    if (!this.state.player1.connected || !this.state.player2.connected) {
      return;
    }

    // Guard: Only notify once
    if (this.preBattleStarted) {
      console.log(`⏭️ Both players connected, but already notified - skipping`);
      return;
    }

    this.preBattleStarted = true;
    console.log(`✅ Both players connected to battle ${this.state.battleId}`);

    // Start periodic ping to keep connection alive
    this.startPingInterval();

    // Notify both players they're connected and ready
    this.sendToPlayer(this.state.player1.playerId, {
      type: "both_ready",
      message: "Both players connected! Preparing battle...",
      roomId: this.state.roomId,
    });
    this.sendToPlayer(this.state.player2.playerId, {
      type: "both_ready",
      message: "Both players connected! Preparing battle...",
      roomId: this.state.roomId,
    });

    // Load player data (decks and partners)
    await this.loadPlayerData();

    // Send pre-battle data to both players
    this.broadcastPreBattleData();

    // Start turn selection process
    this.startTurnSelection();
  }

  /**
   * Manually start the pre-battle sequence
   * Called when both players are ready (not just connected)
   */
  async startPreBattle(): Promise<void> {
    // Guard: Only start pre-battle once
    if (this.preBattleStarted) {
      console.log(`⏭️ Pre-battle already started for ${this.state.battleId} - skipping duplicate call`);
      return;
    }

    this.preBattleStarted = true;
    console.log(`🔄 Starting pre-battle sequence for ${this.state.battleId}...`);

    // Start periodic ping to keep connection alive
    this.startPingInterval();

    // Load player data (decks and partners)
    await this.loadPlayerData();

    // Send pre-battle data to both players
    this.broadcastPreBattleData();

    // Start turn selection process
    this.startTurnSelection();
  }

  /**
   * Start periodic ping to keep WebSocket connection alive
   */
  private startPingInterval(): void {
    // Ping every 30 seconds
    this.pingInterval = setInterval(() => {
      this.sendPingToPlayers();
    }, 30000);

    console.log(`🏓 Started ping interval for battle ${this.state.battleId}`);
  }

  /**
   * Send ping to both players
   */
  private sendPingToPlayers(): void {
    if (this.state.player1.ws) {
      this.state.player1.ws.send({ type: "ping" });
    }
    if (this.state.player2.ws) {
      this.state.player2.ws.send({ type: "ping" });
    }
  }

  /**
   * Load player data (active deck + partner)
   * TODO: Complete implementation - for now just logs
   */
  private async loadPlayerData(): Promise<void> {
    console.log(`📦 Loading player data...`);

    // TODO: Implement proper deck and partner loading
    // For now, just mark as loaded with dummy data
    console.log(`✅ Player data loaded (TODO: implement full loading)`);
    console.log(`   P1: ${this.state.player1.displayName}`);
    console.log(`   P2: ${this.state.player2.displayName}`);
  }

  /**
   * Send pre-battle data to both players
   */
  private broadcastPreBattleData(): void {
    const message = {
      type: "pre_battle_data",
      stage: this.state.stage,
      opponent: {
        // Send opponent info (not full deck!)
        player1: {
          playerId: this.state.player1.playerId,
          displayName: this.state.player1.displayName,
          role: this.state.player1.role,
        },
        player2: {
          playerId: this.state.player2.playerId,
          displayName: this.state.player2.displayName,
          role: this.state.player2.role,
        },
      },
    };

    this.sendToPlayer(this.state.player1.playerId, message);
    this.sendToPlayer(this.state.player2.playerId, message);
  }

  /**
   * Start turn selection process
   */
  private startTurnSelection(): void {
    console.log(`🎲 Starting turn selection...`);

    // Set deadline for auto-selection
    this.state.turnSelectionDeadline =
      Date.now() + TURN_SELECTION_TIMEOUT * 1000;

    // Send turn selection prompt to challenged player (Player 2)
    this.sendToPlayer(this.state.player2.playerId, {
      type: "turn_selection_prompt",
      options: this.state.turnOrderOptions,
      timeoutSeconds: TURN_SELECTION_TIMEOUT,
      deadline: this.state.turnSelectionDeadline,
    });

    // Send waiting message to challenger (Player 1)
    this.sendToPlayer(this.state.player1.playerId, {
      type: "turn_selection_waiting",
      message: `Waiting for ${this.state.player2.displayName} to choose turn order...`,
    });

    // Start auto-select timer
    this.turnSelectionTimer = setTimeout(() => {
      console.log(`⏰ Turn selection timed out, auto-selecting...`);
      this.handleTurnSelection("Option A"); // Default to Option A
    }, TURN_SELECTION_TIMEOUT * 1000);
  }

  /**
   * Handle turn selection from challenged player
   */
  handleTurnSelection(selectedOption: "Option A" | "Option B"): void {
    // Clear timeout
    if (this.turnSelectionTimer) {
      clearTimeout(this.turnSelectionTimer);
      this.turnSelectionTimer = null;
    }

    // Find the selected option
    const option = this.state.turnOrderOptions.find(
      (opt) => opt.label === selectedOption,
    );

    if (!option) {
      console.error(`❌ Invalid turn selection: ${selectedOption}`);
      return;
    }

    // Assign turn order
    if (option.value === "first") {
      this.state.player2.turnOrder = "first";
      this.state.player1.turnOrder = "second";
    } else {
      this.state.player2.turnOrder = "second";
      this.state.player1.turnOrder = "first";
    }

    console.log(`✅ Turn order determined:`);
    console.log(`   ${this.state.player1.displayName}: ${this.state.player1.turnOrder}`);
    console.log(`   ${this.state.player2.displayName}: ${this.state.player2.turnOrder}`);

    // Broadcast turn order result
    this.broadcastTurnOrderResult();

    // TODO: Transition to IN_BATTLE stage
    console.log(`🎮 Pre-battle complete! Ready to start battle...`);
  }

  /**
   * Broadcast battle start to both players with turn order
   */
  private broadcastTurnOrderResult(): void {
    const message = {
      type: "battle_start",
      player1TurnOrder: this.state.player1.turnOrder,
      player2TurnOrder: this.state.player2.turnOrder,
      firstPlayer:
        this.state.player1.turnOrder === "first"
          ? this.state.player1.displayName
          : this.state.player2.displayName,
    };

    console.log(`🎮 Broadcasting battle_start to both players`);
    this.sendToPlayer(this.state.player1.playerId, message);
    this.sendToPlayer(this.state.player2.playerId, message);
  }

  /**
   * Send message to a specific player
   */
  private sendToPlayer(playerId: string, message: unknown): void {
    const player =
      this.state.player1.playerId === playerId
        ? this.state.player1
        : this.state.player2;

    if (player?.ws?.readyState === 1) {
      player.ws.send(message);
    } else {
      console.warn(`⚠️ Cannot send to ${playerId}: WebSocket not ready`);
    }
  }

  /**
   * Cleanup battle resources
   */
  cleanup(): void {
    if (this.turnSelectionTimer) {
      clearTimeout(this.turnSelectionTimer);
      this.turnSelectionTimer = null;
    }

    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
      console.log(`🏓 Stopped ping interval for battle ${this.state.battleId}`);
    }

    console.log(`🧹 Battle ${this.state.battleId} cleaned up`);
  }
}
