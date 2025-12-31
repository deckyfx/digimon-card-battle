/**
 * Battle State Manager - Server-side battle logic
 *
 * All game state is managed here. Clients only receive state updates
 * and send action requests.
 */

import { db, masterCards, playerDecks, deckCards } from "../../db";
import { eq } from "drizzle-orm";
import { isDigivolveOptionCard } from "../../system/PartnerConfig";

/**
 * Card in battle with full data
 */
export interface BattleCard {
  id: string; // Unique instance ID
  number: string;
  name: string;
  type: "digimon" | "option";
  level: string;
  specialty: string;
  hp: number;
  dpr: number; // Digivolve Point Required (cost to digivolve TO this)
  dpb: number; // Digivolve Point Bonus (bonus gained when added to DP pile)
  cAttack: string;
  cPow: number;
  tAttack: string;
  tPow: number;
  xAttack: string;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
  imgSrc: string;
}

/**
 * Partner data for armor digivolution
 */
export interface PartnerData {
  cardId: string;
  armorCardId: string | null; // The armor card this partner can digivolve to
  armorCard: BattleCard | null; // Full armor card data if available
}

/**
 * Snapshot of player state after draw/mulligan for cancel functionality
 */
export interface PrepSnapshot {
  hand: BattleCard[];
  dpPile: BattleCard[];
  activeDigimon: BattleCard[];
  dpTotal: number;
}

/**
 * Player's battle state
 */
export interface PlayerBattleState {
  playerId: string;
  playerName: string;
  deck: BattleCard[];
  hand: BattleCard[];
  dpPile: BattleCard[];
  trash: BattleCard[];
  activeDigimon: BattleCard[]; // Stack of digimon cards (bottom to top: R -> C -> U), only top card attacks
  support: BattleCard | null;
  supportFaceDown: boolean; // True if support card came from deck (unknown to opponent)
  dpTotal: number;
  setupComplete: boolean; // Tracks if player has completed initial setup (draw, mulligan, select active)
  partner: PartnerData | null; // Partner digimon data for armor digivolution
  prepSnapshot: PrepSnapshot | null; // Snapshot for cancel functionality
  selectedAttack: "c" | "t" | "x" | null; // Selected attack for current turn
  pendingSupportCard: BattleCard | null; // Support card pending confirmation
  pendingSupportSource: "hand" | "deck" | null; // Source of pending support card
}

/**
 * Game phases
 */
export type GamePhase =
  | "waiting" // Waiting for players to connect
  | "starting" // Battle starting, determining turn order
  | "draw" // Current player drawing cards
  | "mulligan" // Waiting for mulligan decision
  | "select_active" // Current player selecting active digimon
  | "prep_armor" // Preparation: armor digivolve prompt
  | "prep_dp" // Preparation: add digimon to DP pile
  | "prep_digivolve" // Preparation: digivolve prompt
  | "confirm_end_prep" // Waiting for player to confirm end of preparation
  | "select_attack" // Both players select attack
  | "select_support" // Current player selects support card
  | "confirm_support" // Confirm support card selection
  | "calculating_effect" // Calculate attack effects (TODO: implement)
  | "battle" // Battle resolution (TODO: implement)
  | "end"; // Battle ended

/**
 * Action types that server can request from client
 */
export type ActionType =
  | "confirm_hand" // Ask if player is content with drawn cards
  | "select_active_digimon" // Ask player to select active digimon from hand
  | "confirm_armor_digivolve" // Ask if player wants to armor digivolve
  | "select_dp_card" // Ask player to select a digimon to add to DP pile (or skip)
  | "confirm_digivolve" // Ask if player wants to digivolve (show valid options)
  | "confirm_end_preparation" // Ask if player wants to end preparation phase
  | "select_attack" // Ask player to select attack (Circle, Triangle, or Cross)
  | "select_support_card" // Ask player to select support card from hand or DP pile (or skip)
  | "confirm_support" // Ask if player wants to confirm support card selection

/**
 * Level hierarchy for digivolution
 * R (Rookie) → C (Champion) → U (Ultimate)
 */
const LEVEL_ORDER: Record<string, number> = {
  R: 1,
  C: 2,
  U: 3,
  A: 2, // Armor is equivalent to Champion level
};

/**
 * Get next evolution level
 */
function getNextLevel(currentLevel: string): string | null {
  switch (currentLevel) {
    case "R":
      return "C";
    case "C":
      return "U";
    default:
      return null;
  }
}

/**
 * Full battle state
 */
export interface BattleStateData {
  battleId: string;
  phase: GamePhase;
  currentTurn: 1 | 2; // Which player has the turn (1 or 2)
  turnCount: number;
  player1: PlayerBattleState;
  player2: PlayerBattleState;
  winner: 1 | 2 | null;
  winReason: string | null;
}

/**
 * Messages sent from server to client
 */
export type ServerMessage =
  | { type: "battle_state"; state: BattleStateData }
  | { type: "phase_change"; phase: GamePhase; currentTurn: 1 | 2 }
  | { type: "draw_cards"; playerId: string; cards: BattleCard[] }
  | { type: "hand_update"; playerId: string; hand: BattleCard[] }
  | { type: "deck_update"; playerId: string; deckCount: number }
  | { type: "trash_update"; playerId: string; trash: BattleCard[] }
  | { type: "dp_update"; playerId: string; dpTotal: number; dpPile: BattleCard[] }
  | { type: "digivolve"; playerId: string; from: BattleCard; to: BattleCard }
  | { type: "support_to_trash"; player1Card: BattleCard | null; player2Card: BattleCard | null }
  | {
      type: "action_required";
      playerId: string;
      action: ActionType;
      options?: {
        validCardIds?: string[]; // Card IDs that can be selected
        validCards?: BattleCard[]; // Full card data for digivolve options
        armorCard?: BattleCard; // Armor card for armor digivolve prompt
        message?: string;
        canSkip?: boolean; // Whether player can skip this action
        canRedraw?: boolean; // Whether player can redraw their hand
      };
    }
  | { type: "battle_end"; winner: 1 | 2; reason: string }
  | { type: "error"; message: string };

/**
 * Messages sent from client to server
 */
export type ClientMessage =
  | { type: "join_battle"; battleId: string; playerId: string }
  | { type: "ready" }
  | { type: "mulligan_decision"; keepHand: boolean } // true = keep, false = redraw
  | { type: "select_active"; cardId: string }
  | { type: "armor_digivolve_decision"; accept: boolean } // true = digivolve, false = skip
  | { type: "select_dp_card"; cardId: string | null } // null = skip
  | { type: "digivolve_decision"; cardId: string | null } // null = skip, cardId = digivolve to that card
  | { type: "end_preparation_decision"; confirm: boolean } // true = end preparation, false = cancel and revert
  | { type: "select_attack"; attack: "c" | "t" | "x" }
  | { type: "select_support_card"; cardId: string | null; source: "hand" | "deck" } // null = skip, source = where card came from
  | { type: "confirm_support_decision"; confirm: boolean }; // true = start battle, false = cancel and return to select support

/**
 * Battle instance manager
 */
export class BattleState {
  private state: BattleStateData;
  private onStateChange: (state: BattleStateData) => void;
  private onMessage: (playerId: string, message: ServerMessage) => void;
  private onBroadcast: (message: ServerMessage) => void;

  constructor(
    battleId: string,
    player1Id: string,
    player1Name: string,
    player2Id: string,
    player2Name: string,
    callbacks: {
      onStateChange: (state: BattleStateData) => void;
      onMessage: (playerId: string, message: ServerMessage) => void;
      onBroadcast: (message: ServerMessage) => void;
    }
  ) {
    this.onStateChange = callbacks.onStateChange;
    this.onMessage = callbacks.onMessage;
    this.onBroadcast = callbacks.onBroadcast;

    // Initialize empty state
    this.state = {
      battleId,
      phase: "waiting",
      currentTurn: 1,
      turnCount: 0,
      player1: {
        playerId: player1Id,
        playerName: player1Name,
        deck: [],
        hand: [],
        dpPile: [],
        trash: [],
        activeDigimon: [],
        support: null,
        supportFaceDown: false,
        dpTotal: 0,
        setupComplete: false,
        partner: null,
        prepSnapshot: null,
        selectedAttack: null,
        pendingSupportCard: null,
        pendingSupportSource: null,
      },
      player2: {
        playerId: player2Id,
        playerName: player2Name,
        deck: [],
        hand: [],
        dpPile: [],
        trash: [],
        activeDigimon: [],
        support: null,
        supportFaceDown: false,
        dpTotal: 0,
        setupComplete: false,
        partner: null,
        prepSnapshot: null,
        selectedAttack: null,
        pendingSupportCard: null,
        pendingSupportSource: null,
      },
      winner: null,
      winReason: null,
    };
  }

  /**
   * Get current state
   */
  getState(): BattleStateData {
    return this.state;
  }

  /**
   * Get player number (1 or 2) from player ID
   */
  getPlayerNumber(playerId: string): 1 | 2 | null {
    if (this.state.player1.playerId === playerId) return 1;
    if (this.state.player2.playerId === playerId) return 2;
    return null;
  }

  /**
   * Get player state by ID
   */
  private getPlayerState(playerId: string): PlayerBattleState | null {
    if (this.state.player1.playerId === playerId) return this.state.player1;
    if (this.state.player2.playerId === playerId) return this.state.player2;
    return null;
  }

  /**
   * Get current player's state
   */
  private getCurrentPlayer(): PlayerBattleState {
    return this.state.currentTurn === 1 ? this.state.player1 : this.state.player2;
  }

  /**
   * Get opponent's state
   */
  private getOpponent(): PlayerBattleState {
    return this.state.currentTurn === 1 ? this.state.player2 : this.state.player1;
  }

  /**
   * Initialize battle - load decks and start
   */
  async initialize(): Promise<void> {
    console.log(`[Battle ${this.state.battleId}] Initializing...`);

    // Load and shuffle decks for both players
    await this.loadPlayerDeck(1);
    await this.loadPlayerDeck(2);

    // Determine who goes first (random)
    this.state.currentTurn = Math.random() < 0.5 ? 1 : 2;
    this.state.phase = "starting";
    this.state.turnCount = 1;

    console.log(`[Battle ${this.state.battleId}] Player ${this.state.currentTurn} goes first`);

    // Broadcast initial state
    this.broadcastState();

    // Start the draw phase for first player
    await this.startDrawPhase();
  }

  /**
   * Load a player's deck from database
   */
  private async loadPlayerDeck(playerNum: 1 | 2): Promise<void> {
    const playerState = playerNum === 1 ? this.state.player1 : this.state.player2;

    // Get player's active deck
    const player = await db.query.players.findFirst({
      where: (p, { eq }) => eq(p.id, playerState.playerId),
    });

    if (!player?.activeDeckId) {
      throw new Error(`Player ${playerState.playerName} has no active deck`);
    }

    // Get deck cards
    const deckCardRows = await db
      .select()
      .from(deckCards)
      .where(eq(deckCards.deckId, player.activeDeckId))
      .orderBy(deckCards.position);

    // Get all master cards for lookup
    const allCards = await db.select().from(masterCards);
    const cardMap = new Map(allCards.map((c) => [c.number, c]));

    // Build deck with full card data
    const deck: BattleCard[] = deckCardRows.map((dc, idx) => {
      const card = cardMap.get(dc.cardId);
      if (!card) {
        throw new Error(`Card ${dc.cardId} not found`);
      }
      return {
        id: `${playerState.playerId}-${dc.cardId}-${idx}`,
        number: card.number,
        name: card.name,
        type: card.type as "digimon" | "option",
        level: card.level,
        specialty: card.specialty,
        hp: card.hp,
        dpr: card.dpr,
        dpb: card.dpb,
        cAttack: card.cAttack,
        cPow: card.cPow,
        tAttack: card.tAttack,
        tPow: card.tPow,
        xAttack: card.xAttack,
        xPow: card.xPow,
        xEffect: card.xEffect,
        xEffectSpeed: card.xEffectSpeed,
        support: card.support,
        supportSpeed: card.supportSpeed,
        imgSrc: card.imgSrc,
      };
    });

    // Shuffle deck (Fisher-Yates)
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = deck[i]!;
      deck[i] = deck[j]!;
      deck[j] = temp;
    }

    playerState.deck = deck;
    console.log(`[Battle ${this.state.battleId}] Player ${playerNum} deck loaded: ${deck.length} cards`);
  }

  /**
   * Broadcast current state to all players
   */
  private broadcastState(): void {
    this.onBroadcast({ type: "battle_state", state: this.state });
  }

  /**
   * Start draw phase - current player draws 5 cards
   */
  private async startDrawPhase(): Promise<void> {
    this.state.phase = "draw";
    const currentPlayer = this.getCurrentPlayer();

    console.log(`[Battle ${this.state.battleId}] Starting draw phase for ${currentPlayer.playerName}`);

    // Draw until hand has 5 cards (may be 0-5 cards depending on current hand size)
    const currentHandSize = currentPlayer.hand.length;
    const cardsNeeded = Math.max(0, 5 - currentHandSize);
    const cardsAvailable = currentPlayer.deck.length;

    console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} has ${currentHandSize} cards, needs to draw ${cardsNeeded} cards to reach 5`);

    // Check if player can draw enough cards
    if (cardsAvailable < cardsNeeded) {
      // Player loses - can't draw enough cards
      this.endBattle(
        this.state.currentTurn === 1 ? 2 : 1,
        `${currentPlayer.playerName} cannot draw ${cardsNeeded} cards (only ${cardsAvailable} in deck)`
      );
      return;
    }

    // Draw cards (only if needed)
    let drawnCards: BattleCard[] = [];
    if (cardsNeeded > 0) {
      drawnCards = currentPlayer.deck.splice(0, cardsNeeded);
      currentPlayer.hand.push(...drawnCards);
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} drew ${drawnCards.length} cards, hand now: ${currentPlayer.hand.length} cards`);

      // Notify the player who drew (show the cards)
      this.onMessage(currentPlayer.playerId, {
        type: "draw_cards",
        playerId: currentPlayer.playerId,
        cards: drawnCards,
      });

      // Notify opponent of deck count change (they don't see the cards)
      const opponent = this.getOpponent();
      this.onMessage(opponent.playerId, {
        type: "deck_update",
        playerId: currentPlayer.playerId,
        deckCount: currentPlayer.deck.length,
      });
    } else {
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} already has ${currentHandSize} cards, no draw needed`);
    }

    // Move to mulligan phase - ask player if they want to keep hand
    this.state.phase = "mulligan";
    this.broadcastState();

    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "confirm_hand",
      options: {
        message: "Are you content with these cards?",
        canRedraw: currentPlayer.deck.length >= 5,
      },
    });
  }

  /**
   * Handle mulligan decision from player
   */
  handleMulliganDecision(playerId: string, keepHand: boolean): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "mulligan") {
      this.onMessage(playerId, { type: "error", message: "Not in mulligan phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (keepHand) {
      // Player keeps hand, proceed to select active digimon
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} keeps hand`);
      this.startSelectActivePhase();
    } else {
      // Player wants to redraw - trash current hand and draw new cards
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} mulligans`);
      this.performMulligan();
    }
  }

  /**
   * Perform mulligan - trash hand and draw new cards
   */
  private performMulligan(): void {
    const currentPlayer = this.getCurrentPlayer();
    const opponent = this.getOpponent();

    // Move hand to trash
    const trashedCount = currentPlayer.hand.length;
    currentPlayer.trash.push(...currentPlayer.hand);
    currentPlayer.hand = [];

    console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} trashed ${trashedCount} cards to trash pile (trash now: ${currentPlayer.trash.length})`);

    // Notify clients about trash update
    this.onBroadcast({
      type: "trash_update",
      playerId: currentPlayer.playerId,
      trash: currentPlayer.trash,
    });

    // Check if player can draw 5 new cards
    const cardsNeeded = 5;
    const cardsAvailable = currentPlayer.deck.length;

    if (cardsAvailable < cardsNeeded) {
      // Player loses - can't draw enough cards
      this.endBattle(
        this.state.currentTurn === 1 ? 2 : 1,
        `${currentPlayer.playerName} cannot draw ${cardsNeeded} cards after mulligan (only ${cardsAvailable} in deck)`
      );
      return;
    }

    // Draw new cards
    const drawnCards = currentPlayer.deck.splice(0, cardsNeeded);
    currentPlayer.hand.push(...drawnCards);

    console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} drew ${drawnCards.length} new cards`);

    // Notify the player who drew (show the cards)
    this.onMessage(currentPlayer.playerId, {
      type: "draw_cards",
      playerId: currentPlayer.playerId,
      cards: drawnCards,
    });

    // Notify opponent of deck count change
    this.onMessage(opponent.playerId, {
      type: "deck_update",
      playerId: currentPlayer.playerId,
      deckCount: currentPlayer.deck.length,
    });

    // Broadcast updated state
    this.broadcastState();

    // After mulligan, ask player to confirm hand again
    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "confirm_hand",
      options: {
        message: "Are you content with these cards?",
        canRedraw: currentPlayer.deck.length >= 5,
      },
    });
  }

  /**
   * Start select active digimon phase
   */
  private startSelectActivePhase(): void {
    const currentPlayer = this.getCurrentPlayer();

    // Save snapshot of current state (after draw/mulligan, before making changes)
    currentPlayer.prepSnapshot = {
      hand: [...currentPlayer.hand], // Deep copy of hand array
      dpPile: [...currentPlayer.dpPile], // Deep copy of dpPile array
      activeDigimon: [...currentPlayer.activeDigimon], // Deep copy of activeDigimon stack
      dpTotal: currentPlayer.dpTotal, // 0 at this point
    };

    console.log(`[Battle ${this.state.battleId}] Saved preparation snapshot for ${currentPlayer.playerName}`);

    // Check if player already has an active digimon
    if (currentPlayer.activeDigimon.length > 0) {
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} already has active digimon`);
      // Proceed to preparation phase
      this.startPreparationPhase();
      return;
    }

    // Get valid digimon cards from hand
    const validDigimon = currentPlayer.hand.filter((card) => card.type === "digimon");

    if (validDigimon.length === 0) {
      // Player has no digimon to select - they lose
      this.endBattle(
        this.state.currentTurn === 1 ? 2 : 1,
        `${currentPlayer.playerName} has no Digimon cards to play`
      );
      return;
    }

    this.state.phase = "select_active";
    this.broadcastState();

    console.log(`[Battle ${this.state.battleId}] Asking ${currentPlayer.playerName} to select active digimon`);

    // Ask player to select active digimon
    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "select_active_digimon",
      options: {
        validCardIds: validDigimon.map((c) => c.id),
        message: "Select a Digimon to be your active Digimon",
      },
    });
  }

  /**
   * Handle active digimon selection from player
   */
  handleSelectActive(playerId: string, cardId: string): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "select_active") {
      this.onMessage(playerId, { type: "error", message: "Not in select active phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    // Find the card in hand
    const cardIndex = currentPlayer.hand.findIndex((c) => c.id === cardId);
    if (cardIndex === -1) {
      this.onMessage(playerId, { type: "error", message: "Card not found in hand" });
      return;
    }

    const card = currentPlayer.hand[cardIndex]!;

    // Verify it's a digimon
    if (card.type !== "digimon") {
      this.onMessage(playerId, { type: "error", message: "Selected card is not a Digimon" });
      return;
    }

    // Remove from hand and set as active (add to stack)
    currentPlayer.hand.splice(cardIndex, 1);
    currentPlayer.activeDigimon = [card];

    console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} selected ${card.name} as active`);

    // Broadcast updated state
    this.broadcastState();

    console.log(`[Battle ${this.state.battleId}] Active digimon selection complete for ${currentPlayer.playerName}`);

    // Start preparation phase
    this.startPreparationPhase();
  }

  /**
   * Start the preparation phase after selecting active digimon
   * Flow: Armor check → DP build → Digivolve check → Done
   */
  private startPreparationPhase(): void {
    console.log(`[Battle ${this.state.battleId}] Starting preparation phase`);

    // Step 1: Check for armor digivolve
    this.checkArmorDigivolve();
  }

  /**
   * Check if player can armor digivolve (partner with armor set)
   */
  private checkArmorDigivolve(): void {
    const currentPlayer = this.getCurrentPlayer();

    // Check if active digimon is the partner and has armor
    const topCard = currentPlayer.activeDigimon[currentPlayer.activeDigimon.length - 1];
    if (
      currentPlayer.partner &&
      currentPlayer.partner.armorCard &&
      currentPlayer.activeDigimon.length > 0 &&
      topCard &&
      topCard.number === currentPlayer.partner.cardId
    ) {
      // Partner is active and has armor - prompt for armor digivolve
      this.state.phase = "prep_armor";
      this.broadcastState();

      console.log(
        `[Battle ${this.state.battleId}] Asking ${currentPlayer.playerName} about armor digivolve to ${currentPlayer.partner.armorCard.name}`
      );

      this.onMessage(currentPlayer.playerId, {
        type: "action_required",
        playerId: currentPlayer.playerId,
        action: "confirm_armor_digivolve",
        options: {
          armorCard: currentPlayer.partner.armorCard,
          message: `Digivolve to ${currentPlayer.partner.armorCard.name}?`,
          canSkip: true,
        },
      });
      return;
    }

    // No armor available, proceed to DP build phase
    this.startDPBuildPhase();
  }

  /**
   * Handle armor digivolve decision from player
   */
  handleArmorDigivolveDecision(playerId: string, accept: boolean): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "prep_armor") {
      this.onMessage(playerId, { type: "error", message: "Not in armor digivolve phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (accept && currentPlayer.partner?.armorCard && currentPlayer.activeDigimon.length > 0) {
      // Perform armor digivolve
      const oldDigimon = currentPlayer.activeDigimon[currentPlayer.activeDigimon.length - 1]!;
      const armorCard = currentPlayer.partner.armorCard;

      // Stack armor on top of current digimon (no DP changes, just stacking)
      currentPlayer.activeDigimon.push(armorCard);

      console.log(
        `[Battle ${this.state.battleId}] ${currentPlayer.playerName} armor digivolved ${oldDigimon.name} → ${armorCard.name} (stack size: ${currentPlayer.activeDigimon.length})`
      );

      // Broadcast digivolve event
      this.onBroadcast({
        type: "digivolve",
        playerId: currentPlayer.playerId,
        from: oldDigimon,
        to: armorCard,
      });

      this.broadcastState();
    } else {
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} declined armor digivolve`);
    }

    // Proceed to DP build phase
    this.startDPBuildPhase();
  }

  /**
   * Start DP build phase - allow player to add digimon to DP pile
   */
  private startDPBuildPhase(): void {
    const currentPlayer = this.getCurrentPlayer();

    // Check if DP pile is already at maximum (8 cards)
    if (currentPlayer.dpPile.length >= 8) {
      console.log(
        `[Battle ${this.state.battleId}] ${currentPlayer.playerName} already has ${currentPlayer.dpPile.length} cards in DP pile (max 8), skipping DP selection`
      );
      this.checkDigivolve();
      return;
    }

    // Get digimon cards in hand that can be added to DP pile
    const validDigimon = currentPlayer.hand.filter((card) => card.type === "digimon");

    if (validDigimon.length === 0) {
      // No digimon to add, proceed to digivolve check
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} has no digimon to add to DP pile`);
      this.checkDigivolve();
      return;
    }

    this.state.phase = "prep_dp";
    this.broadcastState();

    console.log(
      `[Battle ${this.state.battleId}] Asking ${currentPlayer.playerName} to select digimon for DP pile (or skip)`
    );

    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "select_dp_card",
      options: {
        validCardIds: validDigimon.map((c) => c.id),
        validCards: validDigimon,
        message: "Select a Digimon to add to your DP pile, or skip",
        canSkip: true,
      },
    });
  }

  /**
   * Handle DP card selection from player
   */
  handleSelectDPCard(playerId: string, cardId: string | null): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "prep_dp") {
      this.onMessage(playerId, { type: "error", message: "Not in DP build phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (cardId) {
      // Check if DP pile is already at maximum
      if (currentPlayer.dpPile.length >= 8) {
        this.onMessage(playerId, { type: "error", message: "DP pile is already at maximum (8 cards)" });
        return;
      }

      // Find the card in hand
      const cardIndex = currentPlayer.hand.findIndex((c) => c.id === cardId);
      if (cardIndex === -1) {
        this.onMessage(playerId, { type: "error", message: "Card not found in hand" });
        return;
      }

      const card = currentPlayer.hand[cardIndex]!;

      if (card.type !== "digimon") {
        this.onMessage(playerId, { type: "error", message: "Only Digimon cards can be added to DP pile" });
        return;
      }

      // Remove from hand and add to DP pile
      currentPlayer.hand.splice(cardIndex, 1);
      currentPlayer.dpPile.push(card);
      currentPlayer.dpTotal += card.dpb;

      console.log(
        `[Battle ${this.state.battleId}] ${currentPlayer.playerName} added ${card.name} to DP pile (+${card.dpb} DPB, total: ${currentPlayer.dpTotal} DP)`
      );

      // Broadcast DP update
      this.onBroadcast({
        type: "dp_update",
        playerId: currentPlayer.playerId,
        dpTotal: currentPlayer.dpTotal,
        dpPile: currentPlayer.dpPile,
      });

      // Broadcast hand update
      this.onMessage(currentPlayer.playerId, {
        type: "hand_update",
        playerId: currentPlayer.playerId,
        hand: currentPlayer.hand,
      });

      this.broadcastState();
    } else {
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} skipped DP build`);
    }

    // Proceed to digivolve check
    this.checkDigivolve();
  }

  /**
   * Check if player can digivolve their active digimon
   */
  private checkDigivolve(): void {
    const currentPlayer = this.getCurrentPlayer();
    const activeDigimonStack = currentPlayer.activeDigimon;

    if (activeDigimonStack.length === 0) {
      this.finishPreparation();
      return;
    }

    // Get the top card (current active form)
    const activeDigimon = activeDigimonStack[activeDigimonStack.length - 1]!;

    // Get next evolution level
    const nextLevel = getNextLevel(activeDigimon.level);

    if (!nextLevel) {
      // Already at max level (Ultimate), can't digivolve further
      console.log(`[Battle ${this.state.battleId}] ${activeDigimon.name} is already at max level`);
      this.finishPreparation();
      return;
    }

    // Find valid digivolve targets in hand
    // Must be: same type (digimon), next level, and player has enough DP for DPR cost
    const validTargets = currentPlayer.hand.filter((card) => {
      if (card.type !== "digimon") return false;
      if (card.level !== nextLevel) return false;
      if (currentPlayer.dpTotal < card.dpr) return false;
      return true;
    });

    if (validTargets.length === 0) {
      console.log(
        `[Battle ${this.state.battleId}] ${currentPlayer.playerName} has no valid digivolve targets (need ${nextLevel} level with DPR <= ${currentPlayer.dpTotal} DP)`
      );
      this.finishPreparation();
      return;
    }

    this.state.phase = "prep_digivolve";
    this.broadcastState();

    console.log(
      `[Battle ${this.state.battleId}] ${currentPlayer.playerName} can digivolve to: ${validTargets.map((c) => c.name).join(", ")}`
    );

    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "confirm_digivolve",
      options: {
        validCardIds: validTargets.map((c) => c.id),
        validCards: validTargets,
        message: `Digivolve ${activeDigimon.name} (Lv.${activeDigimon.level})? You have ${currentPlayer.dpTotal} DP`,
        canSkip: true,
      },
    });
  }

  /**
   * Handle digivolve decision from player
   */
  handleDigivolveDecision(playerId: string, cardId: string | null): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "prep_digivolve") {
      this.onMessage(playerId, { type: "error", message: "Not in digivolve phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (cardId && currentPlayer.activeDigimon.length > 0) {
      // Find the card in hand
      const cardIndex = currentPlayer.hand.findIndex((c) => c.id === cardId);
      if (cardIndex === -1) {
        this.onMessage(playerId, { type: "error", message: "Card not found in hand" });
        return;
      }

      const newDigimon = currentPlayer.hand[cardIndex]!;

      // Get the top card (current active form)
      const oldDigimon = currentPlayer.activeDigimon[currentPlayer.activeDigimon.length - 1]!;

      // Validate digivolve is legal
      const nextLevel = getNextLevel(oldDigimon.level);
      if (newDigimon.level !== nextLevel) {
        this.onMessage(playerId, { type: "error", message: "Invalid digivolve target level" });
        return;
      }

      if (currentPlayer.dpTotal < newDigimon.dpr) {
        this.onMessage(playerId, { type: "error", message: "Not enough DP for digivolution" });
        return;
      }

      // Spend DP (pay DPR cost)
      currentPlayer.dpTotal -= newDigimon.dpr;

      // Move all cards in DP pile to trash
      const dpCardsCount = currentPlayer.dpPile.length;
      if (dpCardsCount > 0) {
        currentPlayer.trash.push(...currentPlayer.dpPile);
        currentPlayer.dpPile = [];
        console.log(
          `[Battle ${this.state.battleId}] ${currentPlayer.playerName} trashed ${dpCardsCount} DP cards to trash (trash now: ${currentPlayer.trash.length})`
        );

        // Notify clients about trash update
        this.onBroadcast({
          type: "trash_update",
          playerId: currentPlayer.playerId,
          trash: currentPlayer.trash,
        });
      }

      // Remove new digimon from hand and stack on top of active (becomes new top/active form)
      currentPlayer.hand.splice(cardIndex, 1);
      currentPlayer.activeDigimon.push(newDigimon);

      console.log(
        `[Battle ${this.state.battleId}] ${currentPlayer.playerName} digivolved ${oldDigimon.name} → ${newDigimon.name} (spent ${newDigimon.dpr} DPR, total DP: ${currentPlayer.dpTotal}, stack size: ${currentPlayer.activeDigimon.length})`
      );

      // Broadcast digivolve event
      this.onBroadcast({
        type: "digivolve",
        playerId: currentPlayer.playerId,
        from: oldDigimon,
        to: newDigimon,
      });

      // Broadcast DP update
      this.onBroadcast({
        type: "dp_update",
        playerId: currentPlayer.playerId,
        dpTotal: currentPlayer.dpTotal,
        dpPile: currentPlayer.dpPile,
      });

      // Broadcast hand update
      this.onMessage(currentPlayer.playerId, {
        type: "hand_update",
        playerId: currentPlayer.playerId,
        hand: currentPlayer.hand,
      });

      this.broadcastState();
    } else {
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} skipped digivolve`);
    }

    // Finish preparation
    this.finishPreparation();
  }

  /**
   * Finish preparation phase and proceed
   */
  /**
   * Ask player to confirm end of preparation phase
   */
  private finishPreparation(): void {
    const currentPlayer = this.getCurrentPlayer();

    console.log(
      `[Battle ${this.state.battleId}] Asking ${currentPlayer.playerName} to confirm end of preparation`
    );

    this.state.phase = "confirm_end_prep";
    this.broadcastState();

    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "confirm_end_preparation",
      options: {
        message: "End preparation phase?",
      },
    });
  }

  /**
   * Handle end preparation confirmation from player
   */
  handleEndPreparationDecision(playerId: string, confirm: boolean): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "confirm_end_prep") {
      this.onMessage(playerId, { type: "error", message: "Not in end preparation confirmation phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (confirm) {
      // Player confirmed - finalize preparation
      currentPlayer.setupComplete = true;

      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} confirmed end of preparation`);

      // Clear snapshot as we're committing the changes
      currentPlayer.prepSnapshot = null;

      // Check if opponent has completed their setup
      const opponent = this.getOpponent();

      if (!opponent.setupComplete) {
        // Switch to opponent's turn for their initial setup
        this.switchToOpponentSetup();
      } else {
        // Both players have completed setup, proceed to battle phase
        this.startBattlePhase();
      }
    } else {
      // Player cancelled - revert to snapshot
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} cancelled preparation, reverting`);
      this.revertPreparationChanges();
    }
  }

  /**
   * Revert player state to preparation snapshot
   */
  private revertPreparationChanges(): void {
    const currentPlayer = this.getCurrentPlayer();

    if (!currentPlayer.prepSnapshot) {
      console.error(
        `[Battle ${this.state.battleId}] Cannot revert - no snapshot available for ${currentPlayer.playerName}`
      );
      this.onMessage(currentPlayer.playerId, { type: "error", message: "Cannot revert - no snapshot available" });
      return;
    }

    console.log(`[Battle ${this.state.battleId}] Reverting ${currentPlayer.playerName} to preparation snapshot`);

    // Restore state from snapshot
    currentPlayer.hand = [...currentPlayer.prepSnapshot.hand];
    currentPlayer.dpPile = [...currentPlayer.prepSnapshot.dpPile];
    currentPlayer.activeDigimon = [...currentPlayer.prepSnapshot.activeDigimon];
    currentPlayer.dpTotal = currentPlayer.prepSnapshot.dpTotal;

    // Broadcast updates
    this.onBroadcast({
      type: "hand_update",
      playerId: currentPlayer.playerId,
      hand: currentPlayer.hand,
    });

    this.onBroadcast({
      type: "dp_update",
      playerId: currentPlayer.playerId,
      dpTotal: currentPlayer.dpTotal,
      dpPile: currentPlayer.dpPile,
    });

    // Go back to select active phase to start over
    // This will broadcast full state including activeDigimon
    this.startSelectActivePhase();
  }

  /**
   * Switch turn to opponent for their initial setup
   */
  private async switchToOpponentSetup(): Promise<void> {
    // Switch current turn to opponent
    this.state.currentTurn = this.state.currentTurn === 1 ? 2 : 1;
    const currentPlayer = this.getCurrentPlayer();

    console.log(`[Battle ${this.state.battleId}] Switching to ${currentPlayer.playerName}'s initial setup`);

    // Broadcast phase change
    this.onBroadcast({
      type: "phase_change",
      phase: "draw",
      currentTurn: this.state.currentTurn,
    });

    // Start draw phase for the new current player
    await this.startDrawPhase();
  }

  /**
   * Start the battle phase after both players have completed setup
   */
  private startBattlePhase(): void {
    this.state.turnCount = 1;

    console.log(`[Battle ${this.state.battleId}] Both players ready! Starting battle`);
    const player1Active = this.state.player1.activeDigimon[this.state.player1.activeDigimon.length - 1];
    const player2Active = this.state.player2.activeDigimon[this.state.player2.activeDigimon.length - 1];
    console.log(`[Battle ${this.state.battleId}] Player 1 active: ${player1Active?.name} (stack: ${this.state.player1.activeDigimon.length})`);
    console.log(`[Battle ${this.state.battleId}] Player 2 active: ${player2Active?.name} (stack: ${this.state.player2.activeDigimon.length})`);

    // Start with attack selection phase
    this.startAttackSelectionPhase();
  }

  /**
   * Start attack selection phase - both players choose attack simultaneously
   */
  private startAttackSelectionPhase(): void {
    this.state.phase = "select_attack";

    // Reset attack selections
    this.state.player1.selectedAttack = null;
    this.state.player2.selectedAttack = null;

    console.log(`[Battle ${this.state.battleId}] Attack selection phase started`);

    // Broadcast phase change
    this.onBroadcast({
      type: "phase_change",
      phase: "select_attack",
      currentTurn: this.state.currentTurn,
    });

    // Ask both players to select attack
    this.onMessage(this.state.player1.playerId, {
      type: "action_required",
      playerId: this.state.player1.playerId,
      action: "select_attack",
      options: {
        message: "Select your attack",
      },
    });

    this.onMessage(this.state.player2.playerId, {
      type: "action_required",
      playerId: this.state.player2.playerId,
      action: "select_attack",
      options: {
        message: "Select your attack",
      },
    });
  }

  /**
   * Handle attack selection from player
   */
  handleSelectAttack(playerId: string, attack: "c" | "t" | "x"): void {
    if (this.state.phase !== "select_attack") {
      this.onMessage(playerId, { type: "error", message: "Not in attack selection phase" });
      return;
    }

    const player = this.state.player1.playerId === playerId ? this.state.player1 : this.state.player2;
    player.selectedAttack = attack;

    console.log(`[Battle ${this.state.battleId}] ${player.playerName} selected ${attack.toUpperCase()} attack`);

    // Check if both players have selected
    if (this.state.player1.selectedAttack && this.state.player2.selectedAttack) {
      console.log(`[Battle ${this.state.battleId}] Both players selected attack, proceeding to support selection`);
      this.startSupportSelectionPhase();
    }
  }

  /**
   * Start support card selection phase - 1st turn player goes first
   */
  private startSupportSelectionPhase(): void {
    this.state.phase = "select_support";
    const currentPlayer = this.getCurrentPlayer();

    console.log(`[Battle ${this.state.battleId}] Support selection phase started for ${currentPlayer.playerName}`);

    // Broadcast phase change
    this.onBroadcast({
      type: "phase_change",
      phase: "select_support",
      currentTurn: this.state.currentTurn,
    });

    // Filter out Digivolve Option cards from hand (can't be used as support)
    const validHandCardIds = currentPlayer.hand
      .filter((card) => !isDigivolveOptionCard(card.number))
      .map((card) => card.id);

    console.log(
      `[Battle ${this.state.battleId}] ${currentPlayer.playerName} has ${validHandCardIds.length} valid support cards in hand (filtered out Digivolve Options)`
    );

    // Ask current player to select support card
    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "select_support_card",
      options: {
        validCardIds: validHandCardIds,
        message: "Select a support card from your hand or Deck pile, or skip",
        canSkip: true,
      },
    });
  }

  /**
   * Handle support card selection from player
   */
  handleSelectSupportCard(playerId: string, cardId: string | null, source: "hand" | "deck"): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn to select support" });
      return;
    }

    if (this.state.phase !== "select_support") {
      this.onMessage(playerId, { type: "error", message: "Not in support selection phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (cardId === null) {
      // Player skipped
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} skipped support card selection`);
      currentPlayer.pendingSupportCard = null;

      // Check if opponent also needs to select
      const opponent = this.getOpponent();
      if (opponent.support === null && opponent.pendingSupportCard === null) {
        // Switch to opponent's support selection
        this.state.currentTurn = this.state.currentTurn === 1 ? 2 : 1;
        this.startSupportSelectionPhase();
      } else {
        // Both players finished, proceed to calculating effect
        this.startCalculatingEffectPhase();
      }
      return;
    }

    // Find the card
    let card: BattleCard | undefined;
    if (source === "hand") {
      const handIndex = currentPlayer.hand.findIndex((c) => c.id === cardId);
      if (handIndex >= 0) {
        card = currentPlayer.hand[handIndex]!;

        // Validate that hand card is not a Digivolve Option
        if (isDigivolveOptionCard(card.number)) {
          this.onMessage(playerId, { type: "error", message: "Digivolve Option cards cannot be used as support" });
          return;
        }

        // Remove from hand immediately (will be returned if cancelled)
        currentPlayer.hand.splice(handIndex, 1);
      }
    } else {
      // Deck - take the top card (can be Digivolve Option - gamble element)
      if (currentPlayer.deck.length > 0) {
        card = currentPlayer.deck[currentPlayer.deck.length - 1];
        // Remove from deck immediately (will be returned if cancelled)
        currentPlayer.deck.pop();
      }
    }

    if (!card) {
      this.onMessage(playerId, { type: "error", message: "Card not found in specified location" });
      return;
    }

    // Set as pending support card
    currentPlayer.pendingSupportCard = card;
    currentPlayer.pendingSupportSource = source;

    console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} selected ${card.name} from ${source} as pending support`);

    // Notify about hand update if card came from hand
    if (source === "hand") {
      this.onBroadcast({
        type: "hand_update",
        playerId: currentPlayer.playerId,
        hand: currentPlayer.hand,
      });
    }

    // Ask for confirmation
    this.state.phase = "confirm_support";
    this.onBroadcast({
      type: "phase_change",
      phase: "confirm_support",
      currentTurn: this.state.currentTurn,
    });

    // Broadcast state so clients can see the pending support card
    this.broadcastState();

    this.onMessage(currentPlayer.playerId, {
      type: "action_required",
      playerId: currentPlayer.playerId,
      action: "confirm_support",
      options: {
        message: "Confirm support card selection?",
      },
    });
  }

  /**
   * Handle support card confirmation
   */
  handleConfirmSupport(playerId: string, confirm: boolean): void {
    const playerNum = this.getPlayerNumber(playerId);
    if (playerNum !== this.state.currentTurn) {
      this.onMessage(playerId, { type: "error", message: "It's not your turn" });
      return;
    }

    if (this.state.phase !== "confirm_support") {
      this.onMessage(playerId, { type: "error", message: "Not in support confirmation phase" });
      return;
    }

    const currentPlayer = this.getCurrentPlayer();

    if (confirm) {
      // Confirm support card
      if (!currentPlayer.pendingSupportCard) {
        this.onMessage(playerId, { type: "error", message: "No pending support card" });
        return;
      }

      currentPlayer.support = currentPlayer.pendingSupportCard;
      currentPlayer.supportFaceDown = currentPlayer.pendingSupportSource === "deck";

      // Card was already removed from hand/deck on selection, so just confirm it
      currentPlayer.pendingSupportCard = null;
      currentPlayer.pendingSupportSource = null;

      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} confirmed support: ${currentPlayer.support.name}`);

      // Broadcast state update
      this.broadcastState();

      // Check if opponent also needs to select support
      const opponent = this.getOpponent();
      if (opponent.support === null && opponent.pendingSupportCard === null) {
        // Switch to opponent's support selection
        this.state.currentTurn = this.state.currentTurn === 1 ? 2 : 1;
        this.startSupportSelectionPhase();
      } else {
        // Both players finished, proceed to calculating effect
        this.startCalculatingEffectPhase();
      }
    } else {
      // Cancel - return card to its source
      console.log(`[Battle ${this.state.battleId}] ${currentPlayer.playerName} cancelled support card selection`);

      if (currentPlayer.pendingSupportCard) {
        if (currentPlayer.pendingSupportSource === "hand") {
          // Return card to hand
          currentPlayer.hand.push(currentPlayer.pendingSupportCard);
          console.log(`[Battle ${this.state.battleId}] Returned ${currentPlayer.pendingSupportCard.name} to hand`);
        } else if (currentPlayer.pendingSupportSource === "deck") {
          // Return card to deck
          currentPlayer.deck.push(currentPlayer.pendingSupportCard);
          console.log(`[Battle ${this.state.battleId}] Returned ${currentPlayer.pendingSupportCard.name} to deck`);
        }
      }

      currentPlayer.pendingSupportCard = null;
      currentPlayer.pendingSupportSource = null;
      this.startSupportSelectionPhase();
    }
  }

  /**
   * Start calculating effect phase (TODO: implement)
   */
  private startCalculatingEffectPhase(): void {
    this.state.phase = "calculating_effect";

    console.log(`[Battle ${this.state.battleId}] Calculating effect phase started`);
    console.log(`[Battle ${this.state.battleId}] Player 1 attack: ${this.state.player1.selectedAttack}`);
    console.log(`[Battle ${this.state.battleId}] Player 2 attack: ${this.state.player2.selectedAttack}`);
    console.log(`[Battle ${this.state.battleId}] Player 1 support: ${this.state.player1.support?.name || "none"}`);
    console.log(`[Battle ${this.state.battleId}] Player 2 support: ${this.state.player2.support?.name || "none"}`);

    // Broadcast phase change
    this.onBroadcast({
      type: "phase_change",
      phase: "calculating_effect",
      currentTurn: this.state.currentTurn,
    });

    // TODO: Implement effect calculation
    // For now, just move to battle resolution phase after a brief delay
    setTimeout(() => {
      this.resolveBattle();
    }, 2000);
  }

  /**
   * Resolve battle (TODO: implement actual battle logic)
   */
  private resolveBattle(): void {
    this.state.phase = "battle";

    console.log(`[Battle ${this.state.battleId}] Battle resolution phase`);

    // Broadcast phase change
    this.onBroadcast({
      type: "phase_change",
      phase: "battle",
      currentTurn: this.state.currentTurn,
    });

    // TODO: Implement actual battle resolution logic
    // For now, just switch turns and start next round after delay
    setTimeout(() => {
      // Move support cards to trash after battle
      const player1SupportCard = this.state.player1.support;
      const player2SupportCard = this.state.player2.support;

      if (player1SupportCard) {
        this.state.player1.trash.push(player1SupportCard);
        console.log(
          `[Battle ${this.state.battleId}] ${this.state.player1.playerName}'s support ${player1SupportCard.name} moved to trash`
        );
        this.state.player1.support = null;
        this.state.player1.supportFaceDown = false;
      }

      if (player2SupportCard) {
        this.state.player2.trash.push(player2SupportCard);
        console.log(
          `[Battle ${this.state.battleId}] ${this.state.player2.playerName}'s support ${player2SupportCard.name} moved to trash`
        );
        this.state.player2.support = null;
        this.state.player2.supportFaceDown = false;
      }

      // Clear pending support selections
      this.state.player1.pendingSupportCard = null;
      this.state.player1.pendingSupportSource = null;
      this.state.player2.pendingSupportCard = null;
      this.state.player2.pendingSupportSource = null;

      // Notify clients about support cards moving to trash
      if (player1SupportCard || player2SupportCard) {
        this.onBroadcast({
          type: "support_to_trash",
          player1Card: player1SupportCard,
          player2Card: player2SupportCard,
        });
      }

      // Broadcast state update
      this.broadcastState();

      // Switch 1st turn
      this.state.currentTurn = this.state.currentTurn === 1 ? 2 : 1;

      console.log(`[Battle ${this.state.battleId}] Turn switched to Player ${this.state.currentTurn}`);

      // Start next turn (draw and preparation)
      this.startDrawPhase();
    }, 2000);
  }

  /**
   * End the battle with a winner
   */
  private endBattle(winner: 1 | 2, reason: string): void {
    this.state.phase = "end";
    this.state.winner = winner;
    this.state.winReason = reason;

    const winnerPlayer = winner === 1 ? this.state.player1 : this.state.player2;
    console.log(`[Battle ${this.state.battleId}] Battle ended! ${winnerPlayer.playerName} wins: ${reason}`);

    // Broadcast final state
    this.broadcastState();

    // Send battle end message
    this.onBroadcast({
      type: "battle_end",
      winner,
      reason,
    });
  }
}

/**
 * Active battles storage (in-memory)
 */
const activeBattles = new Map<string, BattleState>();

/**
 * Get or create a battle instance
 */
export function getBattle(battleId: string): BattleState | undefined {
  return activeBattles.get(battleId);
}

/**
 * Create a new battle
 */
export async function createBattle(
  battleId: string,
  player1Id: string,
  player1Name: string,
  player2Id: string,
  player2Name: string,
  callbacks: {
    onStateChange: (state: BattleStateData) => void;
    onMessage: (playerId: string, message: ServerMessage) => void;
    onBroadcast: (message: ServerMessage) => void;
  }
): Promise<BattleState> {
  const battle = new BattleState(
    battleId,
    player1Id,
    player1Name,
    player2Id,
    player2Name,
    callbacks
  );

  activeBattles.set(battleId, battle);
  await battle.initialize();

  return battle;
}

/**
 * Remove a battle
 */
export function removeBattle(battleId: string): void {
  activeBattles.delete(battleId);
}
