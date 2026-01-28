import type { ElysiaWS } from "elysia/ws";
import type { MasterCard } from "@db/schema";
import { DeckStore } from "@dbstore/DeckStore";
import {
  PlayerPartnerStore,
  type PlayerPartnerWithDetails,
} from "@dbstore/PlayerPartnerStore";
import { MasterCardStore } from "@dbstore/MasterCardStore";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";
import { InBattleCard, type InBattleCardType } from "./InBattleCard";
import { PlayerCards } from "./PlayerCards";
import { CardPosition, type CardPosition as CardPositionType, isInHand, isInActive, isInDP, getHandPosition, getActivePosition, AttackType, type AttackType as AttackTypeType, TurnSelectionOption, type TurnSelectionOption as TurnSelectionOptionType, TurnOrder, type TurnOrder as TurnOrderType } from "./types";
import { isDigivolveOptionCard } from "@src/system/PartnerConfig";
import { CardLevel, CardType } from "@src/types";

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
  label: TurnSelectionOptionType;
  value: TurnOrderType;
}

/**
 * Battle player data - only essential battle information
 * Display info (names, etc.) is already in client, no need to duplicate
 */
export interface BattlePlayerData {
  playerId: string;
  role: PlayerRole;
  cards: InBattleCardType[]; // Deck cards with uniqueId assigned
  partner: PlayerPartnerWithDetails; // Partner with calculatedStats
  ws: ElysiaWS | null;
  connected: boolean;
  turnOrder?: TurnOrderType; // Assigned after turn selection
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
 * Uses PlayerCards class for card management
 * Same pattern as client-side BattleBoardPlayerCards
 */
interface PlayerGameState {
  cards: PlayerCards; // Card collection manager with helper methods

  // Battle stats
  dpTotal: number; // Total DP accumulated (max 90)

  // Battle state
  selectedAttack: AttackType | null;
  supportCard: InBattleCardType | null;
}

/**
 * Helper functions to filter cards by position
 */
function getDeckCards(cards: InBattleCardType[]): InBattleCardType[] {
  return cards.filter((c) => c.position === CardPosition.Deck);
}

function getHandCards(cards: InBattleCardType[]): InBattleCardType[] {
  return cards.filter((c) => isInHand(c.position));
}

function getHandCard(
  cards: InBattleCardType[],
  slot: number,
): InBattleCardType | undefined {
  return cards.find((c) => c.position === getHandPosition(slot - 1));
}

function getActiveCards(cards: InBattleCardType[]): InBattleCardType[] {
  return cards.filter((c) => isInActive(c.position));
}

function getDPCards(cards: InBattleCardType[]): InBattleCardType[] {
  return cards.filter((c) => isInDP(c.position));
}

function getTrashCards(cards: InBattleCardType[]): InBattleCardType[] {
  return cards.filter((c) => c.position === CardPosition.Trash);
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

  // Digivolve phase state tracking
  private digivolvePhaseState: {
    currentSubPhase: "select_dp" | "use_option" | "select_digimon" | null;
    dpSelectionPending: boolean;
    optionSelectionPending: boolean;
    digimonSelectionPending: boolean;
    selectedOptionPosition: CardPosition | null;
    selectedDPCard: { handSlot: number; dpSlot: CardPosition } | null;
  } = {
    currentSubPhase: null,
    dpSelectionPending: false,
    optionSelectionPending: false,
    digimonSelectionPending: false,
    selectedOptionPosition: null,
    selectedDPCard: null,
  };

  constructor(
    roomId: string,
    challengerId: string,
    challengerName: string,
    challengedId: string,
    challengedName: string,
  ) {
    // Generate unique battle ID
    const battleId = `battle_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Randomize turn order options (50/50 which option gets TurnOrder.First)

    const firstIsA = Math.random() < 0.5;
    const turnOrderOptions: TurnOrderOption[] = [
      { label: TurnSelectionOption.OptionA, value: firstIsA ? TurnOrder.First : TurnOrder.Second },
      { label: TurnSelectionOption.OptionB, value: firstIsA ? TurnOrder.Second : TurnOrder.First },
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
        cards: [],
        partner: {} as PlayerPartnerWithDetails,
        ws: null,
        connected: false,
        inBattleReady: false,
      },
      player2: {
        playerId: challengedId,
        role: PlayerRole.CHALLENGED,
        cards: [],
        partner: {} as PlayerPartnerWithDetails,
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
      this.checkBothPlayersConnected();
      return true;
    }

    if (this.state.player2.playerId === playerId) {
      this.state.player2.ws = ws;
      this.state.player2.connected = true;
      this.checkBothPlayersConnected();
      return true;
    }

    return false;
  }

  /**
   * Disconnect a player's WebSocket
   */
  disconnectPlayer(playerId: string): void {
    if (this.state.player1.playerId === playerId) {
      this.state.player1.ws = null;
      this.state.player1.connected = false;
    }

    if (this.state.player2.playerId === playerId) {
      this.state.player2.ws = null;
      this.state.player2.connected = false;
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
      return;
    }

    this.preBattleStarted = true;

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
      return;
    }

    this.preBattleStarted = true;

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
      this.handleTurnSelection(TurnSelectionOption.OptionA); // Default to Option A
    }, TURN_SELECTION_TIMEOUT * 1000);
  }

  /**
   * Handle turn selection from challenged player
   */
  async handleTurnSelection(
    selectedOption: TurnSelectionOptionType,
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
    if (option.value === TurnOrder.First) {
      this.state.player2.turnOrder = TurnOrder.First;
      this.state.player1.turnOrder = TurnOrder.Second;
    } else {
      this.state.player2.turnOrder = TurnOrder.Second;
      this.state.player1.turnOrder = TurnOrder.First;
    }

    // Broadcast turn order result
    this.broadcastTurnOrderResult();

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
      return;
    }

    this.battleStarted = true;

    // Load player data from database
    await this.loadPlayerData();

    // Initialize game state for both players
    this.initializeGameState();

    // DON'T broadcast game state yet - wait for clients to send in_battle_ready

    // Set current turn and idle turn
    this.currentTurn = this.state.player1.turnOrder === TurnOrder.First ? P1 : P2;
    this.idleTurn = this.state.player1.turnOrder === TurnOrder.First ? P2 : P1;
  }

  /**
   * Load player data (active deck + partner)
   * Loads decks and partners from database
   */
  private async loadPlayerData(): Promise<void> {
    // Get room data to access player info
    const room = await BattleRoomStore.getRoomById(this.state.roomId);

    if (!room) {
      throw new Error(`Battle room not found: ${this.state.roomId}`);
    }

    // Load Player 1 data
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
      const p1InBattleDeck = InBattleCard.fromDBDeck(p1DeckCards, P1);

      this.state.player1.cards = p1InBattleDeck;
    }

    const p1Partners = await PlayerPartnerStore.getPlayerPartners(
      room.player1Id,
    );
    if (p1Partners.length > 0) {
      this.state.player1.partner = p1Partners[0]!; // Use first partner for now
    }

    // Load Player 2 data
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
      const p2InBattleDeck = InBattleCard.fromDBDeck(p2DeckCards, P2);

      this.state.player2.cards = p2InBattleDeck;
    }

    const p2Partners = await PlayerPartnerStore.getPlayerPartners(
      room.player2Id,
    );
    if (p2Partners.length > 0) {
      this.state.player2.partner = p2Partners[0]!; // Use first partner for now
    }
  }

  /**
   * Initialize game state for both players
   * Sets up PlayerCards with shuffled decks and battle stats
   */
  private initializeGameState(): void {
    // Clone decks (don't modify original deck data)
    const p1Deck = [...this.state.player1.cards];
    const p2Deck = [...this.state.player2.cards];

    // Shuffle decks
    this.shuffleDeck(p1Deck);
    this.shuffleDeck(p2Deck);

    // Initialize P1 game state with PlayerCards
    const p1Cards = new PlayerCards();
    p1Cards.cards = p1Deck; // All cards start in CardPosition.Deck position
    this.p1GameState = {
      cards: p1Cards,
      dpTotal: 0,
      selectedAttack: null,
      supportCard: null,
    };

    // Initialize P2 game state with PlayerCards
    const p2Cards = new PlayerCards();
    p2Cards.cards = p2Deck; // All cards start in CardPosition.Deck position
    this.p2GameState = {
      cards: p2Cards,
      dpTotal: 0,
      selectedAttack: null,
      supportCard: null,
    };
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
   * Delegates to PlayerCards.drawCardToHand() with built-in validation
   * Returns the card if successfully drew, null if failed
   */
  private drawCardToHand(
    playerKey: PlayerKey,
    slot: number,
  ): InBattleCardType | null {
    const gameState = this.getGameState(playerKey);

    // Use PlayerCards method with all validation built-in
    const result = gameState.cards.drawCardToHand(slot);

    if (!result.success) {
      console.error(`❌ Failed to draw card: ${result.error}`);
      return null;
    }

    return result.card || null;
  }

  /**
   * Discard a card from hand to trash
   * Delegates to PlayerCards.discardFromHand() with built-in validation
   */
  private discardCardFromHand(playerKey: PlayerKey, slot: number): void {
    const gameState = this.getGameState(playerKey);

    // Use PlayerCards method with all validation built-in
    const result = gameState.cards.discardFromHand(slot);

    if (!result.success) {
      console.error(`❌ Failed to discard card: ${result.error}`);
    }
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
    const gameState = this.getGameState(turn);

    // Step 1: Draw cards to fill hand (slots 1-4)
    let drewAtLeastOne = false;
    const turnPlayer = this.getPlayerByKey(turn);

    for (let slot = 1; slot <= 4; slot++) {
      // Only draw if slot is empty (check using PlayerCards helper)
      const handPosition = getHandPosition(slot - 1);
      if (!gameState.cards.getCard(handPosition)) {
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
    const hasActiveDigimon =
      gameState.cards.getTopActiveDigimon() !== undefined;
    const hasDigimon = gameState.cards.getPossibleActiveDigimon().length > 0;

    if (!drewAtLeastOne && !hasActiveDigimon && !hasDigimon) {
      this.declareWinner(idle, turn, "Opponent has no Digimon to fight with!");
      return;
    }

    // Step 3: Determine mulligan options based on game state
    // If no active Digimon AND no Digimon in hand AND still has deck cards → Forced redraw (only "Redraw" option)
    // If has Digimon in hand → Normal mulligan ("Redraw" and "Keep" options)

    let mulliganQuestion: string;
    let mulliganButtons: string[];

    if (!hasDigimon && !hasActiveDigimon && gameState.cards.deckCount > 0) {
      // Forced redraw: no active, no Digimon in hand, but still has cards to draw
      mulliganQuestion = "You must have a Digimon to play. Redraw your hand?";
      mulliganButtons = ["Redraw"]; // Only one option
    } else if (hasDigimon) {
      // Normal mulligan: has Digimon in hand
      mulliganQuestion = "Are you content with your hand?";
      mulliganButtons = ["Redraw", "Keep"];
    } else {
      // Should not reach here (edge case: has active Digimon but no Digimon in hand)
      mulliganQuestion = "Are you content with your hand?";
      mulliganButtons = ["Redraw", "Keep"];
    }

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
      return;
    }

    // Verify correct player is responding
    const expectedPlayer = this.getPlayerByKey(this.mulliganPlayerKey);
    if (expectedPlayer.playerId !== playerId) {
      return;
    }

    const turn = this.mulliganPlayerKey;
    const gameState = this.getGameState(turn);

    // Clear mulligan pending state
    this.mulliganPending = false;
    this.mulliganPlayerKey = null;

    if (choice === "redraw") {
      // Redraw - discard hand to trash and draw new cards

      // Discard all hand cards to trash one by one
      const handCards = gameState.cards.getHandCards();
      for (const card of handCards) {
        // Extract slot number from position (hand-0 → slot 1, hand-1 → slot 2, etc.)
        const slotIndex = parseInt(card.position.split("-")[1] || "0");
        const slot = slotIndex + 1;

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

        // Now actually discard the card
        this.discardCardFromHand(turn, slot);
      }

      // Wait for discard animations to complete before drawing
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Recurse to draw again
      await this.phaseDrawing();
    } else {
      // Keep - proceed to next phase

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

    // Check if already has active Digimon
    if (gameState.cards.getTopActiveDigimon() !== undefined) {
      // TODO: Proceed to next phase (not implemented yet)
      return;
    }

    // Get hand positions with Digimon cards (using PlayerCards shorthand)
    const selectablePositions = gameState.cards.getPossibleActiveDigimon();

    // Convert positions to slot numbers (hand-0 → 1, hand-1 → 2, etc.)
    const selectableSlots = selectablePositions.map((pos) => {
      const slotIndex = parseInt(pos.split("-")[1] || "0");
      return slotIndex + 1; // Convert 0-based to 1-based
    });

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
      return;
    }

    // Verify correct player is responding
    const expectedPlayer = this.getPlayerByKey(
      this.activeDigimonSelectionPlayerKey,
    );
    if (expectedPlayer.playerId !== playerId) {
      return;
    }

    const turn = this.activeDigimonSelectionPlayerKey;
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
    const handPosition = getHandPosition(handSlot - 1);
    const selectedCard = gameState.cards.getCard(handPosition);
    if (!selectedCard) {
      console.error(`❌ No card in hand slot ${handSlot}`);
      return;
    }

    // Verify it's a Digimon card
    if (selectedCard.type !== CardType.Digimon) {
      console.error(`❌ Selected card is not a Digimon: ${selectedCard.type}`);
      return;
    }

    // Check if active digimon is empty (selecting active vs digivolve)
    const hasActiveDigimon =
      gameState.cards.getTopActiveDigimon() !== undefined;

    if (hasActiveDigimon) {
      // TODO: Implement digivolve logic later
      return;
    }

    // Selecting active digimon - apply penalties based on level
    let penaltyFlag: "half" | "quarter" | null = null;
    let penaltyMultiplier = 1;

    if (selectedCard.level === CardLevel.C) {
      penaltyFlag = "half";
      penaltyMultiplier = 0.5;
    } else if (selectedCard.level === CardLevel.U) {
      penaltyFlag = "quarter";
      penaltyMultiplier = 0.25;
    }

    // Apply penalties directly to card stats (will be restored from DB on cancel)
    selectedCard.hp = Math.floor(selectedCard.hp * penaltyMultiplier);
    selectedCard.dpr = Math.floor(selectedCard.dpr * penaltyMultiplier);
    selectedCard.dpb = Math.floor(selectedCard.dpb * penaltyMultiplier);
    selectedCard.cPow = Math.floor(selectedCard.cPow * penaltyMultiplier);
    selectedCard.tPow = Math.floor(selectedCard.tPow * penaltyMultiplier);
    selectedCard.xPow = Math.floor(selectedCard.xPow * penaltyMultiplier);

    // Send set_digimon signal to turn player BEFORE moving card
    // This allows client to animate the move from hand to active
    const turnPlayer = this.getPlayerByKey(turn);
    this.sendToPlayer(turnPlayer.playerId, {
      type: "set_digimon",
      handPosition: handSlot,
      cardUniqueId: selectedCard.uniqueId,
      cardData: selectedCard,
      penaltyFlag: penaltyFlag,
    });

    // Notify opponent about card movement (hand → active)
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "card_moved",
      playerId: turnPlayer.playerId,
      cardUniqueId: selectedCard.uniqueId,
      fromPosition: getHandPosition(handSlot - 1), // Convert 1-indexed to 0-indexed
      toPosition: CardPosition.Active0, // Tentative position (will be confirmed or reverted)
    });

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
      return;
    }

    // Verify correct player is responding
    const expectedPlayer = this.getPlayerByKey(
      this.preparationConfirmationPlayerKey,
    );
    if (expectedPlayer.playerId !== playerId) {
      return;
    }

    const turn = this.preparationConfirmationPlayerKey;
    const gameState = this.getGameState(turn);
    const handSlot = this.preparationConfirmationHandSlot!;
    const card = this.preparationConfirmationCard!;

    if (endPreparation) {
      // Player confirms - finalize card move to active
      console.log(
        `✅ Player ${turn} confirmed preparation (card: ${card.number})`,
      );

      // Move card from hand to active (finalize the move)
      const handPosition = getHandPosition(handSlot - 1);
      const selectedCard = gameState.cards.getCard(handPosition);
      if (selectedCard) {
        const moveResult = selectedCard.moveTo(CardPosition.Active0);
        if (!moveResult.success) {
          console.error(
            `❌ Failed to move card to active: ${moveResult.error}`,
          );
          return;
        }
      }

      // Clear preparation confirmation state
      this.preparationConfirmationPending = false;
      this.preparationConfirmationPlayerKey = null;
      this.preparationConfirmationHandSlot = null;
      this.preparationConfirmationCard = null;

      // Proceed to Digivolve Phase
      await this.phaseDigivolve();
    } else {
      // Player declines - reset stats only (card never moved on server)
      console.log(
        `❌ Player ${turn} declined preparation (card: ${card.number})`,
      );

      // Get card from hand (still in hand position since we never moved it)
      const handPosition = getHandPosition(handSlot - 1);
      const handCard = gameState.cards.getCard(handPosition);
      if (handCard) {
        // Reset card stats to base values (removes penalties)
        const resetSuccess = await this.resetCardStats(handCard, turn);
        if (!resetSuccess) {
          console.error(`❌ Failed to reset card stats for ${handCard.number}`);
          return;
        }
      }

      // Notify opponent that card is moving back from active to hand
      const turnPlayer = this.getPlayerByKey(turn);
      const idlePlayer = this.getPlayerByKey(this.idleTurn!);
      this.sendToPlayer(idlePlayer.playerId, {
        type: "card_moved",
        playerId: turnPlayer.playerId,
        cardUniqueId: card.uniqueId,
        fromPosition: CardPosition.Active0,
        toPosition: handPosition,
      });

      // Clear preparation confirmation state
      this.preparationConfirmationPending = false;
      this.preparationConfirmationPlayerKey = null;
      this.preparationConfirmationHandSlot = null;
      this.preparationConfirmationCard = null;

      // Retry SelectDigimonPhase (recalculate selectable digimon)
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
   * Reset card stats to base values from database
   * Reloads card from database and applies partner corrections if applicable
   * Use this when a card's stats have been modified (penalties, buffs, etc.) and need to be restored
   *
   * @param card - The InBattleCard to reset
   * @param playerKey - The player key (P1 or P2) to get partner data
   * @returns true if stats were successfully reset, false otherwise
   */
  private async resetCardStats(
    card: InBattleCardType,
    playerKey: typeof P1 | typeof P2,
  ): Promise<boolean> {
    // Reload card from database to get base stats
    const baseCard = await MasterCardStore.findByNumber(card.number);
    if (!baseCard) {
      console.error(`❌ Failed to reload card ${card.number} from database`);
      return false;
    }

    // Get player's partner data
    const playerData = this.getPlayerByKey(playerKey);
    const partner = playerData.partner;

    // Check if this card is the player's partner
    if (
      partner &&
      (partner.cardId === baseCard.number ||
        partner.activeArmor === baseCard.number)
    ) {
      // Apply partner stat corrections from calculatedStats
      card.hp = partner.calculatedStats.hp;
      card.dpr = partner.calculatedStats.dpr;
      card.dpb = partner.calculatedStats.dpb;
      card.cPow = partner.calculatedStats.cPow;
      card.tPow = partner.calculatedStats.tPow;
      card.xPow = partner.calculatedStats.xPow;
      card.xEffect = partner.calculatedStats.xEffect;
      card.xEffectSpeed = partner.calculatedStats.xEffectSpeed;
      card.support = partner.calculatedStats.support;
      card.supportSpeed = partner.calculatedStats.supportSpeed;
    } else {
      // Not a partner - restore base stats from database
      card.hp = baseCard.hp;
      card.dpr = baseCard.dpr;
      card.dpb = baseCard.dpb;
      card.cPow = baseCard.cPow;
      card.tPow = baseCard.tPow;
      card.xPow = baseCard.xPow;
      // Note: xEffect, xEffectSpeed, support, supportSpeed are not modified for non-partners
    }

    return true;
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

    // TODO: Send battle end message to both players
    // TODO: Update battle history in database
    // TODO: Clean up battle resources
  }

  /**
   * Broadcast initial game state to both players
   * Sends card arrays so clients can render visuals
   * Both players receive BOTH card arrays to render opponent's cards
   */
  private broadcastInitialGameState(): void {
    const p1State = this.p1GameState!;
    const p2State = this.p2GameState!;

    // Send the card arrays from PlayerCards (with uniqueId and position)
    // Both players get both card arrays for rendering
    // Include player IDs so clients can determine which cards are theirs
    const gameStateMessage = {
      type: "game_state_init",
      player1Id: this.state.player1.playerId,
      player1Cards: p1State.cards.cards, // InBattleCard[] with uniqueId and position
      player2Id: this.state.player2.playerId,
      player2Cards: p2State.cards.cards, // InBattleCard[] with uniqueId and position
    };

    // Send to both players
    this.sendToPlayer(this.state.player1.playerId, gameStateMessage);
    this.sendToPlayer(this.state.player2.playerId, gameStateMessage);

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
    // Mark player as ready
    if (this.state.player1.playerId === playerId) {
      this.state.player1.inBattleReady = true;
    } else if (this.state.player2.playerId === playerId) {
      this.state.player2.inBattleReady = true;
    } else {
      return false;
    }

    // Check if both players are ready
    const bothReady =
      this.state.player1.inBattleReady && this.state.player2.inBattleReady;

    if (bothReady) {
      this.broadcastInitialGameState();
    } else {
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
        this.state.player1.turnOrder === TurnOrder.First
          ? this.player1Data.displayName
          : this.player2Data.displayName,
    };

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

  // =============================================================================
  // DIGIVOLVE PHASE (3 Sub-Phases)
  // =============================================================================

  /**
   * Digivolve Phase - Entry point after Preparation Phase
   * Orchestrates 3 sub-phases: Select DP, Use Option, Select Digimon
   */
  private async phaseDigivolve(): Promise<void> {
    console.log(`🔄 Starting Digivolve Phase for ${this.currentTurn}`);

    // Initialize digivolve phase state
    this.digivolvePhaseState.currentSubPhase = "select_dp";

    // Sub-phase 1: Select DP Card
    await this.subPhaseSelectDP();
  }

  /**
   * Sub-Phase 1: Select DP Card
   * Player places a Digimon card from hand into DP pile
   */
  private async subPhaseSelectDP(): Promise<void> {
    const turn = this.currentTurn!;
    const gameState = this.getGameState(turn);

    // Check eligibility: hand has digimon cards AND DP pile < 8
    const possibleDP = gameState.cards.getPossibleDP();
    const hasDigimonInHand = possibleDP.length > 0;
    const dpNotFull = gameState.cards.dpCount < 8;

    if (!hasDigimonInHand || !dpNotFull) {
      // Skip to next sub-phase
      console.log(
        `⏭️ Skipping DP selection (hasDigimon: ${hasDigimonInHand}, dpNotFull: ${dpNotFull})`,
      );
      await this.subPhaseUseDigivolveOption();
      return;
    }

    // Send selection prompt to turn player
    const turnPlayer = this.getPlayerByKey(turn);
    const selectableSlots = possibleDP.map((pos) => {
      const index = parseInt(pos.split("-")[1]!);
      return index + 1; // Convert 0-indexed to 1-indexed
    });

    this.sendToPlayer(turnPlayer.playerId, {
      type: "select_dp_prompt",
      selectableHandSlots: selectableSlots,
    });

    // Notify opponent
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    const turnPlayerData = this.getPlayerDisplayData(turn);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "dp_selection_waiting",
      opponentName: turnPlayerData.displayName,
    });

    // Set flag
    this.digivolvePhaseState.dpSelectionPending = true;
  }

  /**
   * Handle DP card selection response from client
   * Client has already animated the card, now move it server-side and notify opponent
   */
  async handleDPCardSelection(
    playerId: string,
    handSlot: number,
  ): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayer = this.getPlayerByKey(turn);

    if (turnPlayer.playerId !== playerId) {
      console.error(`❌ Invalid player for DP selection: ${playerId}`);
      return;
    }

    if (!this.digivolvePhaseState.dpSelectionPending) {
      console.error(`❌ No DP selection pending`);
      return;
    }

    const gameState = this.getGameState(turn);
    const handPosition = getHandPosition(handSlot - 1);
    const card = gameState.cards.getCard(handPosition);

    if (!card || card.type !== CardType.Digimon) {
      console.error(`❌ Invalid card for DP: ${card?.number}`);
      return;
    }

    // Find first available DP slot
    const dpSlots: CardPositionType[] = [
      CardPosition.Dp0,
      CardPosition.Dp1,
      CardPosition.Dp2,
      CardPosition.Dp3,
      CardPosition.Dp4,
      CardPosition.Dp5,
      CardPosition.Dp6,
      CardPosition.Dp7,
    ];
    const emptyDPSlot = dpSlots.find((pos) => !gameState.cards.getCard(pos));

    if (!emptyDPSlot) {
      console.error(`❌ No empty DP slot available`);
      return;
    }

    // Move card from hand to DP pile (server-side state update)
    const moveResult = card.moveTo(emptyDPSlot);
    if (!moveResult.success) {
      console.error(`❌ Failed to move card to DP: ${moveResult.error}`);
      return;
    }

    // Calculate new DP total and count
    const dpTotal = gameState.cards.getDPTotal();
    const dpCount = gameState.cards.dpCount;

    // Send confirmation to turn player (already animated, just confirm)
    this.sendToPlayer(turnPlayer.playerId, {
      type: "dp_card_placed",
      handPosition: handSlot,
      dpPosition: emptyDPSlot,
      dpTotal: dpTotal,
      dpCount: dpCount,
    });

    // Notify opponent about card movement
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "card_moved",
      playerId: turnPlayer.playerId,
      cardUniqueId: card.uniqueId,
      fromPosition: handPosition,
      toPosition: emptyDPSlot,
    });

    // Clear flag - ready for next phase
    this.digivolvePhaseState.dpSelectionPending = false;

    // Store the selection for reference
    this.digivolvePhaseState.selectedDPCard = {
      handSlot: handSlot,
      dpSlot: emptyDPSlot,
    };

    // DO NOT proceed to next phase yet - wait for explicit signal

    await this.subPhaseUseDigivolveOption();
  }

  /**
   * Handle DP selection skip response from client
   * Player chooses not to add a DP card and proceeds to next phase
   */
  async handleDPSelectionSkip(playerId: string): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayer = this.getPlayerByKey(turn);

    if (turnPlayer.playerId !== playerId) {
      console.error(`❌ Invalid player for DP selection skip: ${playerId}`);
      return;
    }

    if (!this.digivolvePhaseState.dpSelectionPending) {
      console.error(`❌ No DP selection pending`);
      return;
    }

    console.log(`⏭️ Player ${turn} skipped DP selection`);

    // Clear flag - ready for next phase
    this.digivolvePhaseState.dpSelectionPending = false;

    // Proceed to next sub-phase without adding DP card
    await this.subPhaseUseDigivolveOption();
  }

  /**
   * Sub-Phase 2: Use Digivolve Option Card
   * Player can play a digivolve support card from hand
   */
  private async subPhaseUseDigivolveOption(): Promise<void> {
    const turn = this.currentTurn!;
    const gameState = this.getGameState(turn);

    // Check if hand has digivolve option cards
    const possibleOptions = gameState.cards.getPossibleDigivolveOption();

    if (possibleOptions.length === 0) {
      // Skip to next sub-phase
      console.log(`⏭️ Skipping digivolve option (no options in hand)`);
      await this.subPhaseSelectDigivolveDigimon();
      return;
    }

    // Send selection prompt to turn player
    const turnPlayer = this.getPlayerByKey(turn);
    const selectableSlots = possibleOptions.map((pos) => {
      const index = parseInt(pos.split("-")[1]!);
      return index + 1; // Convert 0-indexed to 1-indexed
    });

    this.sendToPlayer(turnPlayer.playerId, {
      type: "digivolve_option_prompt",
      selectableHandSlots: selectableSlots,
    });

    // Notify opponent
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    const turnPlayerData = this.getPlayerDisplayData(turn);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "digivolve_option_waiting",
      opponentName: turnPlayerData.displayName,
    });

    // Set flag
    this.digivolvePhaseState.optionSelectionPending = true;
  }

  /**
   * Handle digivolve option selection response from client
   */
  async handleDigivolveOptionSelection(
    playerId: string,
    handSlot: number,
  ): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayer = this.getPlayerByKey(turn);

    if (turnPlayer.playerId !== playerId) {
      console.error(`❌ Invalid player for option selection: ${playerId}`);
      return;
    }

    if (!this.digivolvePhaseState.optionSelectionPending) {
      console.error(`❌ No option selection pending`);
      return;
    }

    const gameState = this.getGameState(turn);
    const handPosition = getHandPosition(handSlot - 1);
    const card = gameState.cards.getCard(handPosition);

    if (!card || !isDigivolveOptionCard(card.number)) {
      console.error(`❌ Invalid digivolve option card: ${card?.number}`);
      return;
    }

    // Move card from hand to support
    const moveResult = card.moveTo(CardPosition.Support);
    if (!moveResult.success) {
      console.error(`❌ Failed to move card to support: ${moveResult.error}`);
      return;
    }

    // Send confirmation to turn player
    this.sendToPlayer(turnPlayer.playerId, {
      type: "support_card_placed",
      handPosition: handSlot,
      cardData: card,
    });

    // Notify opponent about card movement
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "card_moved",
      playerId: turnPlayer.playerId,
      cardUniqueId: card.uniqueId,
      fromPosition: handPosition,
      toPosition: CardPosition.Support,
    });

    // Digivolve options are always not applicable for now
    // Move card from support to trash immediately
    const trashResult = card.moveTo(CardPosition.Trash);
    if (!trashResult.success) {
      console.error(`❌ Failed to move card to trash: ${trashResult.error}`);
      return;
    }

    // Send not applicable notification to both players
    this.sendToPlayer(turnPlayer.playerId, {
      type: "support_card_not_applicable",
      reason: "Digivolve option effects not implemented yet",
    });

    this.sendToPlayer(idlePlayer.playerId, {
      type: "card_moved",
      playerId: turnPlayer.playerId,
      cardUniqueId: card.uniqueId,
      fromPosition: CardPosition.Support,
      toPosition: CardPosition.Trash,
    });

    // Clear flag and proceed to next sub-phase
    this.digivolvePhaseState.optionSelectionPending = false;
    await this.subPhaseSelectDigivolveDigimon();
  }

  /**
   * Handle digivolve option selection skip response from client
   * Player chooses not to use a digivolve option and proceeds to next phase
   */
  async handleDigivolveOptionSkip(playerId: string): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayer = this.getPlayerByKey(turn);

    if (turnPlayer.playerId !== playerId) {
      console.error(`❌ Invalid player for option skip: ${playerId}`);
      return;
    }

    if (!this.digivolvePhaseState.optionSelectionPending) {
      console.error(`❌ No option selection pending`);
      return;
    }

    console.log(`⏭️ Player ${turn} skipped digivolve option`);

    // Clear flag - ready for next phase
    this.digivolvePhaseState.optionSelectionPending = false;

    // Proceed to next sub-phase without using option card
    await this.subPhaseSelectDigivolveDigimon();
  }

  /**
   * Sub-Phase 3: Select Digimon to Digivolve
   * Player selects which active digimon to digivolve with which hand card
   */
  private async subPhaseSelectDigivolveDigimon(): Promise<void> {
    const turn = this.currentTurn!;
    const gameState = this.getGameState(turn);

    // Get possible digivolve targets using existing logic
    const possibleDigivolvePositions =
      gameState.cards.getPossibleDigivolveDigimon();

    if (possibleDigivolvePositions.length === 0) {
      // No valid digivolution available, end phase
      console.log(`⏭️ No valid digivolution available, ending Digivolve Phase`);
      await this.completeDigivolvePhase();
      return;
    }

    // Get eligible active digimon slots
    const activeSlots: number[] = [];
    for (let i = 0; i < 3; i++) {
      const activePos = getActivePosition(i);
      const activeCard = gameState.cards.getCard(activePos);
      if (activeCard && activeCard.type === CardType.Digimon) {
        activeSlots.push(i);
      }
    }

    // Send selection prompt to turn player
    const turnPlayer = this.getPlayerByKey(turn);
    const selectableSlots = possibleDigivolvePositions.map((pos) => {
      const index = parseInt(pos.split("-")[1]!);
      return index + 1; // Convert 0-indexed to 1-indexed
    });

    this.sendToPlayer(turnPlayer.playerId, {
      type: "select_digivolve_digimon_prompt",
      selectableHandSlots: selectableSlots,
      eligibleActiveSlots: activeSlots,
    });

    // Notify opponent
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    const turnPlayerData = this.getPlayerDisplayData(turn);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "digivolve_digimon_waiting",
      opponentName: turnPlayerData.displayName,
    });

    // Set flag
    this.digivolvePhaseState.digimonSelectionPending = true;
  }

  /**
   * Handle digivolve digimon selection response from client
   */
  async handleDigivolveDigimonSelection(
    playerId: string,
    handSlot: number,
    activeSlot: number,
  ): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayer = this.getPlayerByKey(turn);

    if (turnPlayer.playerId !== playerId) {
      console.error(`❌ Invalid player for digivolve selection: ${playerId}`);
      return;
    }

    if (!this.digivolvePhaseState.digimonSelectionPending) {
      console.error(`❌ No digivolve selection pending`);
      return;
    }

    const gameState = this.getGameState(turn);
    const handPosition = getHandPosition(handSlot - 1);
    const handCard = gameState.cards.getCard(handPosition);

    if (!handCard || handCard.type !== CardType.Digimon) {
      console.error(`❌ Invalid hand card for digivolve: ${handCard?.number}`);
      return;
    }

    // Validate active slot
    const activePosition = getActivePosition(activeSlot);
    const activeCard = gameState.cards.getCard(activePosition);

    if (!activeCard || activeCard.type !== CardType.Digimon) {
      console.error(`❌ Invalid active digimon at slot ${activeSlot}`);
      return;
    }

    // TODO: Validate digivolution rules (DP requirements, specialty, level progression)
    // For now, use existing getPossibleDigivolveDigimon logic

    // Find the next available active slot for stacking
    // Active slots stack in order: active-0, active-1, active-2
    let targetActiveSlot: CardPosition | null = null;
    for (let i = 0; i < 3; i++) {
      const pos = getActivePosition(i);
      if (!gameState.cards.getCard(pos)) {
        targetActiveSlot = pos;
        break;
      }
    }

    if (!targetActiveSlot) {
      console.error(`❌ No available active slot for digivolution`);
      return;
    }

    // Move hand card to active slot (stacking)
    const moveResult = handCard.moveTo(targetActiveSlot);
    if (!moveResult.success) {
      console.error(`❌ Failed to move card to active: ${moveResult.error}`);
      return;
    }

    // Send confirmation to turn player
    this.sendToPlayer(turnPlayer.playerId, {
      type: "digimon_digivolved",
      handPosition: handSlot,
      activePosition: activeSlot,
      cardData: handCard,
    });

    // Notify opponent about card movement
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);
    this.sendToPlayer(idlePlayer.playerId, {
      type: "card_moved",
      playerId: turnPlayer.playerId,
      cardUniqueId: handCard.uniqueId,
      fromPosition: handPosition,
      toPosition: targetActiveSlot,
    });

    // Clear flag and complete phase
    this.digivolvePhaseState.digimonSelectionPending = false;
    await this.completeDigivolvePhase();
  }

  /**
   * Handle digivolve digimon selection skip response from client
   * Player chooses not to digivolve and completes the digivolve phase
   */
  async handleDigivolveDigimonSkip(playerId: string): Promise<void> {
    const turn = this.currentTurn!;
    const turnPlayer = this.getPlayerByKey(turn);

    if (turnPlayer.playerId !== playerId) {
      console.error(`❌ Invalid player for digivolve skip: ${playerId}`);
      return;
    }

    if (!this.digivolvePhaseState.digimonSelectionPending) {
      console.error(`❌ No digivolve selection pending`);
      return;
    }

    console.log(`⏭️ Player ${turn} skipped digivolve digimon`);

    // Clear flag - ready to complete phase
    this.digivolvePhaseState.digimonSelectionPending = false;

    // Complete phase without digivolving
    await this.completeDigivolvePhase();
  }

  /**
   * Complete Digivolve Phase and check for turn switch
   */
  private async completeDigivolvePhase(): Promise<void> {
    console.log(`✅ Digivolve Phase complete`);

    // Reset digivolve phase state
    this.digivolvePhaseState = {
      currentSubPhase: null,
      dpSelectionPending: false,
      optionSelectionPending: false,
      digimonSelectionPending: false,
      selectedOptionPosition: null,
      selectedDPCard: null,
    };

    // Send phase complete notification to both players
    const turnPlayer = this.getPlayerByKey(this.currentTurn!);
    const idlePlayer = this.getPlayerByKey(this.idleTurn!);

    this.sendToPlayer(turnPlayer.playerId, {
      type: "digivolve_phase_complete",
    });

    this.sendToPlayer(idlePlayer.playerId, {
      type: "digivolve_phase_complete",
    });

    // Check if opponent has active digimon
    const idleGameState = this.getGameState(this.idleTurn!);
    const opponentHasActiveDigimon =
      idleGameState.cards.getTopActiveDigimon() !== undefined;

    if (!opponentHasActiveDigimon) {
      // Notify current turn player about why turn is switching
      console.log(`🔄 Opponent has no active digimon, switching turns`);

      const turnPlayer = this.getPlayerByKey(this.currentTurn!);
      const idlePlayer = this.getPlayerByKey(this.idleTurn!);
      const idlePlayerData = this.getPlayerDisplayData(this.idleTurn!);

      // Send notification to current turn player (losing turn)
      this.sendToPlayer(turnPlayer.playerId, {
        type: "turn_switch_notification",
        opponentName: idlePlayerData.displayName,
        reason: "no_active_digimon",
        receivingTurn: false, // Current player is LOSING the turn
      });

      // Also notify idle player (receiving turn)
      this.sendToPlayer(idlePlayer.playerId, {
        type: "turn_switch_notification",
        opponentName: this.getPlayerDisplayData(this.currentTurn!).displayName,
        reason: "no_active_digimon",
        receivingTurn: true, // Idle player is GETTING the turn
      });

      // Switch turns
      await this.switchTurn();
    } else {
      // Proceed to next phase (TODO: implement next phase)
      // TODO: implement next phase
      console.log(`⏭️ Proceeding to next phase (not implemented yet)`);
    }
  }

  /**
   * Switch turn to other player
   */
  private async switchTurn(): Promise<void> {
    // Swap current turn
    const oldTurn = this.currentTurn!;
    this.currentTurn = this.currentTurn === P1 ? P2 : P1;
    this.idleTurn = this.idleTurn === P1 ? P2 : P1;

    const newTurnPlayer = this.getPlayerByKey(this.currentTurn);

    // Notify both players
    this.sendToPlayer(this.state.player1.playerId, {
      type: "turn_switch",
      newTurnPlayer: newTurnPlayer.playerId,
    });

    this.sendToPlayer(this.state.player2.playerId, {
      type: "turn_switch",
      newTurnPlayer: newTurnPlayer.playerId,
    });

    // Start drawing phase for new turn player
    console.log(
      `🎲 Turn switched to ${this.currentTurn}, starting drawing phase`,
    );
    await this.phaseDrawing();
  }

  /**
   * Cleanup battle resources
   */
  cleanup(): void {
    if (this.turnSelectionTimer) {
      clearTimeout(this.turnSelectionTimer);
      this.turnSelectionTimer = null;
    }
  }
}
