import type { ElysiaWS } from "elysia/ws";
import type { PlayerPartner, MasterCard } from "@db/schema";
import { DeckStore } from "@dbstore/DeckStore";
import { PlayerPartnerStore } from "@dbstore/PlayerPartnerStore";
import { MasterCardStore } from "@dbstore/MasterCardStore";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";
import type { InBattleCard } from "./types";
import { createInBattleDeck } from "./types";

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
 * Battle player data - only essential battle information
 * Display info (names, etc.) is already in client, no need to duplicate
 */
export interface BattlePlayerData {
  playerId: string;
  role: PlayerRole;
  deck: InBattleCard[]; // Deck cards with uniqueId assigned
  partner: PlayerPartner;
  ws: ElysiaWS | null;
  connected: boolean;
  turnOrder?: "first" | "second"; // Assigned after turn selection
  inBattleReady: boolean; // Client sent in_battle_ready signal
}

/**
 * Player display data for reference (not part of battle state)
 */
export interface PlayerDisplayData {
  playerId: string;
  displayName: string;
  role: PlayerRole;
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
 * Server timeout: 10 seconds
 */
const TURN_SELECTION_TIMEOUT = 10;

/**
 * Player key constants
 */
const P1 = "p1" as const;
const P2 = "p2" as const;
type PlayerKey = typeof P1 | typeof P2;

/**
 * Game state for battle (per player)
 */
interface PlayerGameState {
  hand: Map<number, InBattleCard>; // Hand slots 1-4
  deck: InBattleCard[]; // Remaining deck
  active: InBattleCard[]; // Active Digimon stack (top = current)
  dp: InBattleCard[]; // DP pile (max 8 cards)
  trash: InBattleCard[]; // Discard pile

  // Battle stats
  dpTotal: number; // Total DP accumulated (max 90)

  // Battle state
  selectedAttack: "c" | "t" | "x" | null;
  supportCard: InBattleCard | null;
}

/**
 * BattleGame class
 * Manages a single battle instance through all three stages
 */
export class BattleGame {
  private state: BattleGameState;
  private turnSelectionTimer: NodeJS.Timeout | null = null;
  private preBattleStarted: boolean = false; // Guard to prevent starting pre-battle twice
  private battleStarted: boolean = false; // Guard to prevent starting battle twice

  // Player display data (for reference when sending messages)
  private player1Data: PlayerDisplayData;
  private player2Data: PlayerDisplayData;

  // Battle state tracking
  private currentTurn: PlayerKey | null = null; // Current turn player (p1/p2)
  private idleTurn: PlayerKey | null = null; // Idle/waiting player (p1/p2)

  // Game state for each player
  private p1GameState: PlayerGameState | null = null;
  private p2GameState: PlayerGameState | null = null;

  // Mulligan state tracking
  private mulliganPending: boolean = false;
  private mulliganPlayerKey: PlayerKey | null = null;

  // Active Digimon selection state tracking
  private activeDigimonSelectionPending: boolean = false;
  private activeDigimonSelectionPlayerKey: PlayerKey | null = null;

  // Preparation phase confirmation state tracking
  private preparationConfirmationPending: boolean = false;
  private preparationConfirmationPlayerKey: PlayerKey | null = null;
  private preparationConfirmationHandSlot: number | null = null;
  private preparationConfirmationCard: InBattleCard | null = null;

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

    // Store player display data for reference
    this.player1Data = {
      playerId: challengerId,
      displayName: challengerName,
      role: PlayerRole.CHALLENGER,
    };

    this.player2Data = {
      playerId: challengedId,
      displayName: challengedName,
      role: PlayerRole.CHALLENGED,
    };

    this.state = {
      battleId,
      roomId,
      stage: BattleStage.PRE_BATTLE,
      player1: {
        playerId: challengerId,
        role: PlayerRole.CHALLENGER,
        deck: [],
        partner: {} as PlayerPartner,
        ws: null,
        connected: false,
        inBattleReady: false,
      },
      player2: {
        playerId: challengedId,
        role: PlayerRole.CHALLENGED,
        deck: [],
        partner: {} as PlayerPartner,
        ws: null,
        connected: false,
        inBattleReady: false,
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
      console.log(`🔌 Player 1 (${playerId}) connected`);
      this.checkBothPlayersConnected();
      return true;
    }

    if (this.state.player2.playerId === playerId) {
      this.state.player2.ws = ws;
      this.state.player2.connected = true;
      console.log(`🔌 Player 2 (${playerId}) connected`);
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
      console.log(`🔌 Player 1 (${playerId}) disconnected`);
    }

    if (this.state.player2.playerId === playerId) {
      this.state.player2.ws = null;
      this.state.player2.connected = false;
      console.log(`🔌 Player 2 (${playerId}) disconnected`);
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
      console.log(
        `⏭️ Pre-battle already started for ${this.state.battleId} - skipping duplicate call`,
      );
      return;
    }

    this.preBattleStarted = true;
    console.log(
      `🔄 Starting pre-battle sequence for ${this.state.battleId}...`,
    );

    // Send pre-battle data to both players
    this.broadcastPreBattleData();

    // Start turn selection process
    this.startTurnSelection();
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
        player1: this.player1Data,
        player2: this.player2Data,
      },
    };

    this.sendToPlayer(this.state.player1.playerId, message);
    this.sendToPlayer(this.state.player2.playerId, message);
  }

  /**
   * Start turn selection process
   */
  private async startTurnSelection(): Promise<void> {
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
      message: `Waiting for ${this.player2Data.displayName} to choose turn order...`,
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
  async handleTurnSelection(
    selectedOption: "Option A" | "Option B",
  ): Promise<void> {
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
    console.log(
      `   ${this.player1Data.displayName}: ${this.state.player1.turnOrder}`,
    );
    console.log(
      `   ${this.player2Data.displayName}: ${this.state.player2.turnOrder}`,
    );

    // Broadcast turn order result
    this.broadcastTurnOrderResult();

    console.log(`🎮 Pre-battle complete! Battle started.`);

    // Start the battle (await async initialization)
    await this.startBattle();
  }

  /**
   * Start the battle
   * Guards against double calls - will only execute once
   */
  private async startBattle(): Promise<void> {
    // Guard: prevent double start
    if (this.battleStarted) {
      console.log(
        `⏭️ Battle already started for room ${this.state.roomId} - skipping duplicate call`,
      );
      return;
    }

    this.battleStarted = true;
    console.log(`🎮 Battle Started for room: ${this.state.roomId}`);

    // Load player data from database
    await this.loadPlayerData();

    // Initialize game state for both players
    this.initializeGameState();

    // DON'T broadcast game state yet - wait for clients to send in_battle_ready
    console.log(
      `⏳ Waiting for both players to send in_battle_ready signal...`,
    );

    // Set current turn and idle turn
    this.currentTurn = this.state.player1.turnOrder === "first" ? P1 : P2;
    this.idleTurn = this.state.player1.turnOrder === "first" ? P2 : P1;

    // Get display data for logging
    const firstPlayerData = this.getPlayerDisplayData(this.currentTurn);
    const secondPlayerData = this.getPlayerDisplayData(this.idleTurn);

    console.log(`📋 Turn order:`);
    console.log(`   1st: ${firstPlayerData.displayName} (${this.currentTurn})`);
    console.log(`   2nd: ${secondPlayerData.displayName} (${this.idleTurn})`);
  }

  /**
   * Load player data (active deck + partner)
   * Loads decks and partners from database
   */
  private async loadPlayerData(): Promise<void> {
    console.log(`📦 Loading player data...`);

    // Get room data to access player info
    const room = await BattleRoomStore.getRoomById(this.state.roomId);

    if (!room) {
      throw new Error(`Battle room not found: ${this.state.roomId}`);
    }

    // Load Player 1 data
    console.log(`   Loading P1 (${room.player1.displayName})...`);
    if (room.player1.activeDeckId) {
      const p1DeckCardIds = await DeckStore.getDeckCards(
        room.player1.activeDeckId,
      );

      // Fetch each card individually
      const p1DeckCards: MasterCard[] = [];
      for (const cardId of p1DeckCardIds) {
        const card = await MasterCardStore.findByNumber(cardId);
        if (card) {
          p1DeckCards.push(card);
        }
      }

      // Convert to InBattleCard with uniqueId assigned
      const p1InBattleDeck = createInBattleDeck(p1DeckCards, P1);

      this.state.player1.deck = p1InBattleDeck;
      console.log(
        `      Deck: ${p1InBattleDeck.length} cards (with uniqueId assigned)`,
      );
    } else {
      console.warn(`      ⚠️ P1 has no active deck!`);
    }

    const p1Partners = await PlayerPartnerStore.getPlayerPartners(
      room.player1Id,
    );
    if (p1Partners.length > 0) {
      this.state.player1.partner = p1Partners[0]!; // Use first partner for now
      console.log(`      Partner: Level ${p1Partners[0]!.level}`);
    }

    // Load Player 2 data
    console.log(`   Loading P2 (${room.player2.displayName})...`);
    if (room.player2.activeDeckId) {
      const p2DeckCardIds = await DeckStore.getDeckCards(
        room.player2.activeDeckId,
      );

      // Fetch each card individually
      const p2DeckCards: MasterCard[] = [];
      for (const cardId of p2DeckCardIds) {
        const card = await MasterCardStore.findByNumber(cardId);
        if (card) {
          p2DeckCards.push(card);
        }
      }

      // Convert to InBattleCard with uniqueId assigned
      const p2InBattleDeck = createInBattleDeck(p2DeckCards, P2);

      this.state.player2.deck = p2InBattleDeck;
      console.log(
        `      Deck: ${p2InBattleDeck.length} cards (with uniqueId assigned)`,
      );
    } else {
      console.warn(`      ⚠️ P2 has no active deck!`);
    }

    const p2Partners = await PlayerPartnerStore.getPlayerPartners(
      room.player2Id,
    );
    if (p2Partners.length > 0) {
      this.state.player2.partner = p2Partners[0]!; // Use first partner for now
      console.log(`      Partner: Level ${p2Partners[0]!.level}`);
    }

    console.log(`✅ Player data loaded`);
  }

  /**
   * Initialize game state for both players
   * Sets up decks, hands, and battle stats
   */
  private initializeGameState(): void {
    console.log(`🎴 Initializing game state...`);

    // Clone decks (don't modify original deck data)
    const p1Deck = [...this.state.player1.deck];
    const p2Deck = [...this.state.player2.deck];

    // Shuffle decks
    this.shuffleDeck(p1Deck);
    this.shuffleDeck(p2Deck);

    // Initialize P1 game state
    this.p1GameState = {
      hand: new Map(),
      deck: p1Deck,
      active: [],
      dp: [],
      trash: [],
      dpTotal: 0,
      selectedAttack: null,
      supportCard: null,
    };

    // Initialize P2 game state
    this.p2GameState = {
      hand: new Map(),
      deck: p2Deck,
      active: [],
      dp: [],
      trash: [],
      dpTotal: 0,
      selectedAttack: null,
      supportCard: null,
    };

    console.log(`✅ Game state initialized`);
    console.log(`   P1 deck: ${p1Deck.length} cards`);
    console.log(`   P2 deck: ${p2Deck.length} cards`);
  }

  /**
   * Shuffle a deck using Fisher-Yates algorithm
   */
  private shuffleDeck(deck: InBattleCard[]): void {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = deck[i];
      deck[i] = deck[j]!;
      deck[j] = temp!;
    }
  }

  /**
   * Get game state by player key
   */
  private getGameState(key: PlayerKey): PlayerGameState {
    const gameState = key === P1 ? this.p1GameState : this.p2GameState;
    if (!gameState) {
      throw new Error(`Game state not initialized for ${key}`);
    }
    return gameState;
  }

  /**
   * Draw a card from deck to hand at specific slot
   * Returns the card if successfully drew, null if deck is empty
   */
  private drawCardToHand(
    playerKey: PlayerKey,
    slot: number,
  ): InBattleCard | null {
    const gameState = this.getGameState(playerKey);

    // Check if deck is empty
    if (gameState.deck.length === 0) {
      console.log(`❌ Cannot draw - ${playerKey} deck is empty`);
      return null;
    }

    // Draw card from top of deck
    const card = gameState.deck.pop()!;
    gameState.hand.set(slot, card);

    console.log(
      `🃏 ${playerKey} drew card to slot ${slot}: ${card.name} (${card.uniqueId})`,
    );
    return card;
  }

  /**
   * Discard a card from hand to trash
   */
  private discardCardFromHand(playerKey: PlayerKey, slot: number): void {
    const gameState = this.getGameState(playerKey);

    const card = gameState.hand.get(slot);
    if (!card) {
      console.warn(`⚠️ No card in slot ${slot} to discard`);
      return;
    }

    gameState.hand.delete(slot);
    gameState.trash.push(card);

    console.log(`🗑️ ${playerKey} discarded ${card.name} from slot ${slot}`);
  }

  /**
   * Check if player has any Digimon in hand
   */
  private hasDigimonInHand(playerKey: PlayerKey): boolean {
    const gameState = this.getGameState(playerKey);

    for (const card of gameState.hand.values()) {
      if (card.type === "digimon") {
        return true;
      }
    }

    return false;
  }

  // =============================================================================
  // BATTLE FLOW PHASES (based on legacy BattleServer.ts logic)
  // =============================================================================

  /**
   * Phase 1: Drawing Phase
   * - Player draws cards to fill hand (slots 1-4)
   * - Check for auto-loss (no cards to draw, no Digimon)
   * - Force redraw if no Digimon in hand
   * - Ask player: "Redraw" or "Keep"
   */
  private async phaseDrawing(): Promise<void> {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const turnPlayerData = this.getPlayerDisplayData(turn);
    const gameState = this.getGameState(turn);

    console.log(
      `🎴 [Phase 1] Drawing Phase - ${turnPlayerData.displayName}'s turn`,
    );

    // Step 1: Draw cards to fill hand (slots 1-4)
    let drewAtLeastOne = false;
    const turnPlayer = this.getPlayerByKey(turn);

    for (let slot = 1; slot <= 4; slot++) {
      // Only draw if slot is empty
      if (!gameState.hand.has(slot)) {
        const card = this.drawCardToHand(turn, slot);
        if (card) {
          drewAtLeastOne = true;

          // Send card_drawn event to both players
          const message = {
            type: "card_drawn" as const,
            playerId: turnPlayer.playerId,
            cardUniqueId: card.uniqueId,
            handSlot: slot,
          };
          this.sendToPlayer(this.state.player1.playerId, message);
          this.sendToPlayer(this.state.player2.playerId, message);
        }
      }
    }

    // Step 2: Check for auto-loss
    // Player loses if: can't draw + no active digimon + no digimon in hand
    const hasActiveDigimon = gameState.active.length > 0;
    const hasDigimon = this.hasDigimonInHand(turn);

    if (!drewAtLeastOne && !hasActiveDigimon && !hasDigimon) {
      console.log(
        `💀 ${turnPlayerData.displayName} cannot draw, has no active Digimon, and no Digimon in hand - AUTO LOSS`,
      );
      this.declareWinner(idle, turn, "Opponent has no Digimon to fight with!");
      return;
    }

    // Step 3: Determine mulligan options based on game state
    // If no active Digimon AND no Digimon in hand AND still has deck cards → Forced redraw (only "Redraw" option)
    // If has Digimon in hand → Normal mulligan ("Redraw" and "Keep" options)

    let mulliganQuestion: string;
    let mulliganButtons: string[];

    if (!hasDigimon && !hasActiveDigimon && gameState.deck.length > 0) {
      // Forced redraw: no active, no Digimon in hand, but still has cards to draw
      console.log(
        `🔄 ${turnPlayerData.displayName} has no active Digimon and no Digimon in hand - FORCED REDRAW`,
      );
      mulliganQuestion = "You must have a Digimon to play. Redraw your hand?";
      mulliganButtons = ["Redraw"]; // Only one option
    } else if (hasDigimon) {
      // Normal mulligan: has Digimon in hand
      console.log(
        `✅ ${turnPlayerData.displayName} has ${gameState.hand.size} cards with at least one Digimon`,
      );
      mulliganQuestion = "Are you content with your hand?";
      mulliganButtons = ["Redraw", "Keep"];
    } else {
      // Should not reach here (edge case: has active Digimon but no Digimon in hand)
      console.warn(
        `⚠️ Unexpected state: has active Digimon but no Digimon in hand`,
      );
      mulliganQuestion = "Are you content with your hand?";
      mulliganButtons = ["Redraw", "Keep"];
    }

    console.log(`   Asking player: ${mulliganButtons.join(" or ")}`);

    // Set mulligan pending state
    this.mulliganPending = true;
    this.mulliganPlayerKey = turn;

    // Wait a bit to ensure card_drawn events are processed first
    // This allows the client to queue draw animations before showing the prompt
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Send mulligan prompt to current turn player
    // NOTE: Client should queue this to display AFTER all draw animations complete
    this.sendToPlayer(turnPlayer.playerId, {
      type: "mulligan_prompt",
      question: mulliganQuestion,
      buttons: mulliganButtons,
    });

    console.log(
      `⏳ Waiting for ${turnPlayerData.displayName} to respond to mulligan...`,
    );
    // Response will be handled by handleMulliganResponse()
  }

  /**
   * Handle mulligan response from player
   * Called from battleHandler when player responds to mulligan prompt
   */
  public async handleMulliganResponse(
    playerId: string,
    choice: "keep" | "redraw",
  ): Promise<void> {
    // Verify mulligan is pending
    if (!this.mulliganPending || !this.mulliganPlayerKey) {
      console.warn(`⚠️ Received mulligan response but no mulligan pending`);
      return;
    }

    // Verify correct player is responding
    const expectedPlayer = this.getPlayerByKey(this.mulliganPlayerKey);
    if (expectedPlayer.playerId !== playerId) {
      console.warn(
        `⚠️ Received mulligan response from wrong player: ${playerId}`,
      );
      return;
    }

    const turn = this.mulliganPlayerKey;
    const turnPlayerData = this.getPlayerDisplayData(turn);
    const gameState = this.getGameState(turn);

    // Clear mulligan pending state
    this.mulliganPending = false;
    this.mulliganPlayerKey = null;

    if (choice === "redraw") {
      // Redraw - discard hand to trash and draw new cards
      console.log(`🔄 ${turnPlayerData.displayName} chose to redraw`);

      // Discard all hand cards to trash one by one
      const slots = Array.from(gameState.hand.keys());
      for (const slot of slots) {
        const card = gameState.hand.get(slot);
        if (card) {
          // Send discard event to both players BEFORE actually discarding
          // This allows clients to queue animations
          const discardMessage = {
            type: "card_discarded" as const,
            playerId: expectedPlayer.playerId,
            cardUniqueId: card.uniqueId,
            handSlot: slot,
          };
          this.sendToPlayer(this.state.player1.playerId, discardMessage);
          this.sendToPlayer(this.state.player2.playerId, discardMessage);

          // Small delay between discards for animation sequencing
          await new Promise((resolve) => setTimeout(resolve, 50));
        }

        // Now actually discard the card
        this.discardCardFromHand(turn, slot);
      }

      // Wait for discard animations to complete before drawing
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Recurse to draw again
      await this.phaseDrawing();
    } else {
      // Keep - proceed to next phase
      console.log(`✅ ${turnPlayerData.displayName} chose to keep hand`);

      // Proceed to Select Active Digimon Phase
      await this.phaseSelectActiveDigimon();
    }
  }

  /**
   * Phase 2: Select Active Digimon
   * - Check if player has active Digimon
   * - If not, prompt to select from hand
   * - Send selectable hand slots with penalty indicators
   */
  private async phaseSelectActiveDigimon(): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayerData = this.getPlayerDisplayData(turn);
    const gameState = this.getGameState(turn);

    console.log(
      `🎯 [Phase 2] Select Active Digimon - ${turnPlayerData.displayName}'s turn`,
    );

    // Check if already has active Digimon
    if (gameState.active.length > 0) {
      console.log(
        `   ${turnPlayerData.displayName} already has active Digimon, skipping selection`,
      );
      // TODO: Proceed to next phase (not implemented yet)
      console.log(`✅ Select Active Digimon Phase complete - next: TBD`);
      return;
    }

    // Scan hand for Digimon cards (slots 1-4)
    const selectableSlots: number[] = [];

    for (const [slot, card] of gameState.hand) {
      if (slot >= 1 && slot <= 4 && card.type === "digimon") {
        selectableSlots.push(slot);
      }
    }

    // Sort slots in order
    selectableSlots.sort((a, b) => a - b);

    console.log(
      `   Found ${selectableSlots.length} Digimon cards in hand: slots ${selectableSlots.join(", ")}`,
    );

    // Set selection pending state
    this.activeDigimonSelectionPending = true;
    this.activeDigimonSelectionPlayerKey = turn;

    // Send selection prompt to current turn player
    const turnPlayer = this.getPlayerByKey(turn);
    this.sendToPlayer(turnPlayer.playerId, {
      type: "select_active_digimon",
      selectableHandSlots: selectableSlots,
    });

    // Send notification to idle player (opponent)
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    const idlePlayerData = this.getPlayerDisplayData(this.idleTurn!);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "opponent_selecting_digimon",
      opponentName: turnPlayerData.displayName,
    });

    console.log(
      `⏳ Waiting for ${turnPlayerData.displayName} to select active Digimon...`,
    );
    console.log(`   ${idlePlayerData.displayName} is watching...`);
    // Response will be handled by handleActiveDigimonSelection()
  }

  /**
   * Handle active Digimon selection response from player
   * Called from battleHandler when player selects a card
   */
  public async handleActiveDigimonSelection(
    playerId: string,
    handSlot: number,
  ): Promise<void> {
    // Verify selection is pending
    if (
      !this.activeDigimonSelectionPending ||
      !this.activeDigimonSelectionPlayerKey
    ) {
      console.warn(
        `⚠️ Received active Digimon selection but no selection pending`,
      );
      return;
    }

    // Verify correct player is responding
    const expectedPlayer = this.getPlayerByKey(
      this.activeDigimonSelectionPlayerKey,
    );
    if (expectedPlayer.playerId !== playerId) {
      console.warn(
        `⚠️ Received active Digimon selection from wrong player: ${playerId}`,
      );
      return;
    }

    const turn = this.activeDigimonSelectionPlayerKey;
    const turnPlayerData = this.getPlayerDisplayData(turn);
    const gameState = this.getGameState(turn);

    // Clear selection pending state
    this.activeDigimonSelectionPending = false;
    this.activeDigimonSelectionPlayerKey = null;

    // Validate slot number
    if (handSlot < 1 || handSlot > 4) {
      console.error(`❌ Invalid hand slot: ${handSlot}`);
      return;
    }

    // Get selected card
    const selectedCard = gameState.hand.get(handSlot);
    if (!selectedCard) {
      console.error(`❌ No card in hand slot ${handSlot}`);
      return;
    }

    // Verify it's a Digimon card
    if (selectedCard.type !== "digimon") {
      console.error(`❌ Selected card is not a Digimon: ${selectedCard.type}`);
      return;
    }

    console.log(
      `✅ ${turnPlayerData.displayName} selected ${selectedCard.name} from slot ${handSlot}`,
    );

    // Check if active digimon is empty (selecting active vs digivolve)
    const hasActiveDigimon = gameState.active.length > 0;

    if (hasActiveDigimon) {
      // TODO: Implement digivolve logic later
      console.log(`⏳ Digivolve logic not implemented yet`);
      return;
    }

    // Selecting active digimon - apply penalties based on level
    let penaltyFlag: "half" | "quarter" | null = null;
    let penaltyMultiplier = 1;

    if (selectedCard.level === "C") {
      penaltyFlag = "half";
      penaltyMultiplier = 0.5;
      console.log(`   ⚠️ Level C card - applying HALF penalty`);
    } else if (selectedCard.level === "U") {
      penaltyFlag = "quarter";
      penaltyMultiplier = 0.25;
      console.log(`   ⚠️ Level U card - applying QUARTER penalty`);
    } else {
      console.log(
        `   ✅ Level ${selectedCard.level || "R"} or Partner - no penalty`,
      );
    }

    // Create modified card with penalties applied
    const modifiedCard: typeof selectedCard = {
      ...selectedCard,
      hp: Math.floor(selectedCard.hp * penaltyMultiplier),
      dpr: Math.floor(selectedCard.dpr * penaltyMultiplier),
      dpb: Math.floor(selectedCard.dpb * penaltyMultiplier),
      cPow: Math.floor(selectedCard.cPow * penaltyMultiplier),
      tPow: Math.floor(selectedCard.tPow * penaltyMultiplier),
      xPow: Math.floor(selectedCard.xPow * penaltyMultiplier),
    };

    // Log card data with penalties
    console.log(`📋 Selected Card Data (with penalties):`, {
      uniqueId: modifiedCard.uniqueId,
      number: modifiedCard.number,
      name: modifiedCard.name,
      level: modifiedCard.level,
      penaltyFlag,
      hp: `${selectedCard.hp} → ${modifiedCard.hp}`,
      dpr: `${selectedCard.dpr} → ${modifiedCard.dpr}`,
      dpb: `${selectedCard.dpb} → ${modifiedCard.dpb}`,
      cPow: `${selectedCard.cPow} → ${modifiedCard.cPow}`,
      tPow: `${selectedCard.tPow} → ${modifiedCard.tPow}`,
      xPow: `${selectedCard.xPow} → ${modifiedCard.xPow}`,
    });

    // Move card from hand to active (tentative - waiting for confirmation)
    gameState.hand.delete(handSlot);
    gameState.active.push(modifiedCard);

    // Send set_digimon signal to turn player
    const turnPlayer = this.getPlayerByKey(turn);
    this.sendToPlayer(turnPlayer.playerId, {
      type: "set_digimon",
      handPosition: handSlot,
      cardUniqueId: modifiedCard.uniqueId,
      cardData: modifiedCard,
      penaltyFlag: penaltyFlag,
    });

    console.log(`📤 Sent set_digimon signal to ${turnPlayerData.displayName}`);

    // Notify opponent about card movement (hand → active)
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    const idlePlayerData = this.getPlayerDisplayData(this.idleTurn!);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "card_moved",
      playerId: turnPlayer.playerId,
      cardUniqueId: modifiedCard.uniqueId,
      fromPosition: `hand-${handSlot - 1}`, // Convert 1-indexed to 0-indexed
      toPosition: "active-0", // Tentative position (will be confirmed or reverted)
    });
    console.log(
      `   📤 Notified ${idlePlayerData.displayName} of opponent card movement`,
    );

    console.log(`   ⏳ Waiting for preparation phase confirmation...`);

    // Set flag to indicate we're waiting for preparation confirmation
    // IMPORTANT: Store ORIGINAL card (selectedCard) not modified one
    // This ensures if player cancels and retries, penalties are calculated from base stats
    this.preparationConfirmationPending = true;
    this.preparationConfirmationPlayerKey = turn;
    this.preparationConfirmationHandSlot = handSlot;
    this.preparationConfirmationCard = selectedCard; // Store original, not modifiedCard
  }

  /**
   * Handle preparation phase confirmation response
   *
   * @param playerId - Player ID responding
   * @param endPreparation - true = yes (proceed), false = no (retry)
   */
  public async handlePreparationResponse(
    playerId: string,
    endPreparation: boolean,
  ): Promise<void> {
    // Verify confirmation is pending
    if (
      !this.preparationConfirmationPending ||
      !this.preparationConfirmationPlayerKey
    ) {
      console.warn(
        `⚠️ Received preparation response but no confirmation pending`,
      );
      return;
    }

    // Verify correct player is responding
    const expectedPlayer = this.getPlayerByKey(
      this.preparationConfirmationPlayerKey,
    );
    if (expectedPlayer.playerId !== playerId) {
      console.warn(
        `⚠️ Received preparation response from wrong player: ${playerId}`,
      );
      return;
    }

    const turn = this.preparationConfirmationPlayerKey;
    const turnPlayerData = this.getPlayerDisplayData(turn);
    const gameState = this.getGameState(turn);
    const handSlot = this.preparationConfirmationHandSlot!;
    const card = this.preparationConfirmationCard!;

    console.log(
      `📥 ${turnPlayerData.displayName} responded: ${endPreparation ? "YES (end preparation)" : "NO (retry)"}`,
    );

    if (endPreparation) {
      // Player confirms - keep card in active, proceed to next phase
      console.log(`✅ Active Digimon confirmed: ${card.name}`);
      console.log(`   HP: ${card.hp}, DPR: ${card.dpr}, DPB: ${card.dpb}`);

      // Clear preparation confirmation state
      this.preparationConfirmationPending = false;
      this.preparationConfirmationPlayerKey = null;
      this.preparationConfirmationHandSlot = null;
      this.preparationConfirmationCard = null;

      // TODO: Proceed to next phase (DigivolvePhase)
      console.log(`⏳ Digivolve phase not implemented yet`);
    } else {
      // Player declines - move card back to hand, retry selection
      console.log(
        `🔄 Player declined - moving card back to hand slot ${handSlot}`,
      );

      // Move card from active back to hand
      // `card` is the ORIGINAL card (selectedCard) stored in preparationConfirmationCard
      // This ensures penalties are recalculated from base stats on retry
      const activeIndex = gameState.active.findIndex(
        (c) => c.uniqueId === card.uniqueId,
      );
      if (activeIndex !== -1) {
        gameState.active.splice(activeIndex, 1); // Remove penalized card from active
        gameState.hand.set(handSlot, card); // Put original card back to hand
      }

      // Notify opponent about card movement (active → hand)
      const turnPlayer = this.getPlayerByKey(turn);
      const idlePlayer = this.getPlayerByKey(this.idleTurn!);
      const idlePlayerData = this.getPlayerDisplayData(this.idleTurn!);
      this.sendToPlayer(idlePlayer.playerId, {
        type: "card_moved",
        playerId: turnPlayer.playerId,
        cardUniqueId: card.uniqueId,
        fromPosition: "active-0",
        toPosition: `hand-${handSlot - 1}`, // Convert 1-indexed to 0-indexed
      });
      console.log(
        `   📤 Notified ${idlePlayerData.displayName} of opponent card movement (back to hand)`,
      );

      // Clear preparation confirmation state
      this.preparationConfirmationPending = false;
      this.preparationConfirmationPlayerKey = null;
      this.preparationConfirmationHandSlot = null;
      this.preparationConfirmationCard = null;

      // Retry SelectDigimonPhase (recalculate selectable digimon)
      console.log(`🔄 Restarting Select Active Digimon phase...`);
      await this.phaseSelectActiveDigimon();
    }
  }

  /**
   * Helper: Get player by key (p1/p2)
   */
  private getPlayerByKey(key: typeof P1 | typeof P2): BattlePlayerData {
    return key === P1 ? this.state.player1 : this.state.player2;
  }

  /**
   * Helper: Get player display data by key (p1/p2)
   */
  private getPlayerDisplayData(key: typeof P1 | typeof P2): PlayerDisplayData {
    return key === P1 ? this.player1Data : this.player2Data;
  }

  /**
   * Declare winner and end battle
   */
  private declareWinner(
    winner: PlayerKey,
    loser: PlayerKey,
    reason: string,
  ): void {
    const winnerData = this.getPlayerDisplayData(winner);
    const loserData = this.getPlayerDisplayData(loser);

    console.log(`🏆 WINNER: ${winnerData.displayName}`);
    console.log(`   Reason: ${reason}`);

    // TODO: Send battle end message to both players
    // TODO: Update battle history in database
    // TODO: Clean up battle resources
  }

  /**
   * Broadcast initial game state to both players
   * Sends shuffled deck arrays so clients can render visuals
   * Both players receive BOTH decks to render opponent's deck back
   */
  private broadcastInitialGameState(): void {
    console.log(`📡 Broadcasting shuffled decks to both players...`);

    const p1State = this.p1GameState!;
    const p2State = this.p2GameState!;

    // Send the actual shuffled deck arrays (with uniqueId)
    // Both players get both decks for rendering
    // Include player IDs so clients can determine which deck is theirs
    const gameStateMessage = {
      type: "game_state_init",
      player1Id: this.state.player1.playerId,
      player1Deck: p1State.deck, // InBattleCard[] with uniqueId
      player2Id: this.state.player2.playerId,
      player2Deck: p2State.deck, // InBattleCard[] with uniqueId
    };

    console.log(
      `   P1 (${this.state.player1.playerId}): ${p1State.deck.length} cards (shuffled)`,
    );
    console.log(
      `   P2 (${this.state.player2.playerId}): ${p2State.deck.length} cards (shuffled)`,
    );

    // Send to both players
    this.sendToPlayer(this.state.player1.playerId, gameStateMessage);
    this.sendToPlayer(this.state.player2.playerId, gameStateMessage);

    console.log(`✅ Shuffled decks broadcasted`);

    this.phaseDrawing();
  }

  /**
   * Handle in-battle ready signal from player
   * Broadcasts game state when both players are ready
   *
   * @param playerId - Player ID who sent ready signal
   * @returns True if both players are ready, false otherwise
   */
  public setPlayerInBattleReady(playerId: string): boolean {
    console.log(`📥 Player ${playerId} sent in_battle_ready signal`);

    // Mark player as ready
    if (this.state.player1.playerId === playerId) {
      this.state.player1.inBattleReady = true;
    } else if (this.state.player2.playerId === playerId) {
      this.state.player2.inBattleReady = true;
    } else {
      console.error(`❌ Unknown player ID: ${playerId}`);
      return false;
    }

    // Check if both players are ready
    const bothReady =
      this.state.player1.inBattleReady && this.state.player2.inBattleReady;

    if (bothReady) {
      console.log(
        `✅ Both players in-battle ready! Broadcasting game state...`,
      );
      this.broadcastInitialGameState();
    } else {
      console.log(`⏳ Waiting for other player to be in-battle ready...`);
      // Send waiting message to the ready player
      const message = {
        type: "in_battle_waiting",
        message: "Waiting for opponent to load battle scene...",
      };
      this.sendToPlayer(playerId, message);
    }

    return bothReady;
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
          ? this.player1Data.displayName
          : this.player2Data.displayName,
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

    console.log(`🧹 Battle ${this.state.battleId} cleaned up`);
  }
}
