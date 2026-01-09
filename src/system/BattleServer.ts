import { EventEmitter } from "events";
import { encode } from "@msgpack/msgpack";
import type { masterCards, playerPartners } from "../db/schema";
import type { Specialty } from "./types";
import {
  isDigivolveOptionCard,
  isPartnerCard,
  getPartnerArmors,
  isArmorCard,
  getPartnerForArmor,
} from "./PartnerConfig";
import { EffectRunner } from "./EffectRunner";
import type { PlayerContext, EffectContext } from "./EffectContext";
import {
  PlayerBattleStateServer,
  ActiveDigimonValue,
  SupportCardValue,
} from "./battle-state";

/**
 * Card data from database
 */
type CardData = typeof masterCards.$inferSelect;

/**
 * Partner data from database
 */
type PartnerData = typeof playerPartners.$inferSelect;

/**
 * Player data structure for battle
 */
interface PlayerData {
  id: string;
  name: string;
  deck_name: string;
  deck_cards: CardData[];
  partners: PartnerData[];
  armors: CardData[];
}

/**
 * BattleServer - Event-Driven Battle System (System Layer)
 *
 * Contains all battle logic and emits events when state changes.
 * Does NOT directly interact with WebSockets - that's the Server layer's job.
 *
 * Architecture:
 * - Receives commands via method calls (e.g., input())
 * - Processes game logic internally
 * - Emits events to notify listeners of changes
 * - Server layer listens to events and forwards to clients
 */

const P1 = "p1";
const P2 = "p2";

const DEBUG__HALT_AFTER_DRAW_CARD = false;
const DEBUG__LOCK_FIRST_TURN = P2;
const DEBUG__THROTTLE_BATTLE_PROGRESS = false;

class BattleServer extends EventEmitter {
  id: string;
  client: {
    p1: string; // client_id
    p2: string; // client_id
  };
  players: {
    p1: PlayerData;
    p2: PlayerData;
  };
  effectRunner: EffectRunner;
  state: {
    p1: PlayerBattleStateServer;
    p2: PlayerBattleStateServer;
  };
  currentTurn: typeof P1 | typeof P2 | null; // Current turn player
  idleTurn: typeof P1 | typeof P2 | null; // Idle/waiting player
  history: any[];
  pendingCommands: Map<
    string,
    {
      type: string;
      player: typeof P1 | typeof P2;
      data: any;
      resolve?: (answer: string) => void;
    }
  >;

  /**
   * Create a new battle instance
   * @param battleId - Unique battle ID
   * @param p1Data - Player 1 data
   * @param p2Data - Player 2 data
   */
  constructor(battleId: string, p1Data: PlayerData, p2Data: PlayerData) {
    super();
    this.id = battleId;
    this.client = {
      p1: p1Data.id,
      p2: p2Data.id,
    };
    this.players = {
      p1: p1Data,
      p2: p2Data,
    };
    this.effectRunner = new EffectRunner();

    this.state = {
      p1: new PlayerBattleStateServer(p1Data.name, p1Data.deck_name),
      p2: new PlayerBattleStateServer(p2Data.name, p2Data.deck_name),
    };

    this.currentTurn = null; // Will be set when battle begins
    this.idleTurn = null;
    this.history = [];
    this.pendingCommands = new Map();

    console.log(`[BattleServer ${this.id}] Created battle`);
    console.log(`  Player 1: ${p1Data.name} (${p1Data.deck_name})`);
    console.log(`  Player 2: ${p2Data.name} (${p2Data.deck_name})`);
  }

  /**
   * Handle player input/action
   * @param playerId - Player who sent the input
   * @param data - Input data
   */
  input(playerId: string, data: any) {
    console.log(`[BattleServer ${this.id}] Player ${playerId} input:`, data);

    // Check if this is a report response
    if (data.type === "report" && typeof data.data === "string") {
      this.handleReport(playerId, data.data);
      return;
    }

    // Check if this is an attack response
    if (data.type === "attack" && typeof data.data === "string") {
      this.handleAttackResponse(playerId, data.data);
      return;
    }

    // Add to history
    this.history.push({
      playerId,
      action: data,
      timestamp: Date.now(),
    });

    // Emit event to notify listeners
    this.emit("playerAction", {
      battleId: this.id,
      playerId,
      action: data,
    });
  }

  /**
   * Handle report response from client
   * Format: report:[command-id]:[answer]
   */
  private handleReport(playerId: string, report: string) {
    const parts = report.split(":");
    const commandId = parts[1];
    const answer = parts[2] || "";

    // Check format validity - answer can be empty string for skip, but must exist
    if (!commandId || parts.length < 3) {
      console.warn(`[BattleServer ${this.id}] Invalid report format`);
      return;
    }

    console.log(
      `[BattleServer ${this.id}] Report received: ${commandId} -> ${answer}`
    );

    // Look up pending command
    const pending = this.pendingCommands.get(commandId);

    if (!pending) {
      console.warn(
        `[BattleServer ${this.id}] Unknown command ID: ${commandId}`
      );
      return;
    }

    // Verify player matches
    const playerKey = playerId === this.client.p1 ? P1 : P2;
    if (playerKey !== pending.player) {
      console.warn(`[BattleServer ${this.id}] Report from wrong player`);
      return;
    }

    // Resolve promise
    if (pending.resolve) {
      pending.resolve(answer);
    }

    // Remove from pending
    this.pendingCommands.delete(commandId);
  }

  /**
   * Handle attack response from client
   * Format: attack:[command-id]:[player]:[attack]
   */
  private handleAttackResponse(playerId: string, attackData: string) {
    const parts = attackData.split(":");
    const commandId = parts[1];
    const player = parts[2] as typeof P1 | typeof P2;
    const attack = parts[3] as "c" | "t" | "x";

    if (!commandId || !player || !attack) {
      console.warn(`[BattleServer ${this.id}] Invalid attack response format`);
      return;
    }

    console.log(
      `[BattleServer ${this.id}] Attack received: ${player} chose ${attack}`
    );

    // Look up pending command
    const pending = this.pendingCommands.get(commandId);

    if (!pending || pending.type !== "attack") {
      console.warn(
        `[BattleServer ${this.id}] Unknown attack command ID: ${commandId}`
      );
      return;
    }

    // Verify player matches
    const playerKey = playerId === this.client.p1 ? P1 : P2;
    if (playerKey !== player) {
      console.warn(`[BattleServer ${this.id}] Attack from wrong player`);
      return;
    }

    // Store attack choice in pending data
    if (!pending.data.attacks) {
      pending.data.attacks = {};
    }
    pending.data.attacks[player] = attack;

    // Check if both players have selected
    if (pending.data.attacks[P1] && pending.data.attacks[P2]) {
      // Resolve promise with both attacks
      if (pending.resolve) {
        pending.resolve(JSON.stringify(pending.data.attacks));
      }
      this.pendingCommands.delete(commandId);
    }
  }

  /**
   * Generate unique command ID
   * @returns UUID string for command tracking
   */
  private generateCommandId(): string {
    return crypto.randomUUID();
  }

  /**
   * Prompt for user confirmation in debug mode
   * @param message - Message to display to user
   */
  private async debugPrompt(message: string): Promise<void> {
    if (!DEBUG__THROTTLE_BATTLE_PROGRESS) return;

    console.log(`\n${message}`);
    console.log("Press ENTER to continue...");

    // Wait for user input (works in both Node.js and Bun)
    return new Promise((resolve) => {
      process.stdin.once("data", () => {
        resolve();
      });
    });
  }

  /**
   * Shuffle an array using Fisher-Yates algorithm
   * @param array - Array to shuffle
   * @returns Shuffled array
   */
  private shuffle<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = shuffled[i];
      shuffled[i] = shuffled[j]!;
      shuffled[j] = temp!;
    }
    return shuffled;
  }

  /**
   * Broadcast move-card UI animation command with source/target after states
   * @param player - Player making the move ("p1" or "p2")
   * @param from - Source zone (e.g., "deck", "hand-1", "active")
   * @param to - Target zone (e.g., "hand-2", "active", "trash")
   * @param movingCardId - Card being moved ("", "back", or card number)
   * @param sourceAfterCardId - Optional: What source shows after (auto-calculated if not provided)
   * @param targetAfterCardId - Optional: What target shows after (auto-calculated if not provided)
   */
  private broadcastUIEffectMoveCard(
    player: typeof P1 | typeof P2,
    from: string,
    to: string,
    movingCardId: string,
    sourceAfterCardId?: string,
    targetAfterCardId?: string
  ) {
    const playerState = this.state[player];

    // Auto-calculate sourceAfterCardId if not provided
    let sourceAfter = sourceAfterCardId;
    if (sourceAfter === undefined) {
      if (from === "deck") {
        sourceAfter = playerState.deck.length > 0 ? "back" : "";
      } else if (from === "trash") {
        sourceAfter =
          playerState.trash.length > 0
            ? playerState.trash[playerState.trash.length - 1]?.number || ""
            : "";
      } else if (from === "dp") {
        sourceAfter = playerState.dp.length > 0 ? "back" : "";
      } else if (from === "active") {
        sourceAfter =
          playerState.active.length > 0
            ? playerState.active[playerState.active.length - 1]?.number || ""
            : "";
      } else {
        // Hand slots, support, etc. - become empty
        sourceAfter = "";
      }
    }

    // Auto-calculate targetAfterCardId if not provided
    let targetAfter = targetAfterCardId;
    if (targetAfter === undefined) {
      // Usually the card that just arrived (for piles it becomes the new top)
      targetAfter = movingCardId;
    }

    this.broadcastCommand(
      `ui|${this.generateCommandId()}|move-card|${player}|${from}|${to}|${movingCardId}|${sourceAfter}|${targetAfter}`
    );
  }

  /**
   * Send a dialog message to specific player
   * @param targetPlayer - Which player should see this ("p1" or "p2")
   * @param speaker - Who is speaking (e.g., "System", player name, character name)
   * @param message - The dialog text
   */
  private broadcastDialog(
    targetPlayer: typeof P1 | typeof P2,
    speaker: string,
    message: string
  ) {
    this.sendServerCommand(
      targetPlayer,
      `ui|${this.generateCommandId()}|dialog|${targetPlayer}|${speaker}|${message}`
    );
  }

  /**
   * Draw a card from deck to hand slot
   * @param player - Target player
   * @param slot - Hand slot number (1-4)
   */
  private drawCardToHand(player: typeof P1 | typeof P2, slot: number) {
    const playerState = this.state[player];

    // Pop card from deck
    const card = playerState.deck.shift();

    if (card) {
      // Send visual move command FIRST (before state update)
      const movingCardId = card.number || "";
      this.broadcastUIEffectMoveCard(
        player,
        "deck",
        `hand-${slot}`,
        movingCardId
      );

      // Add to hand state
      playerState.hand.set(slot, card);

      // Update UI values for both players (includes hand_cards sync)
      playerState.deckCount = playerState.deck.length;
      this.broadcastStateValues();
    }
  }

  /**
   * Discard a card from hand to trash
   * @param player - Target player
   * @param slot - Hand slot number (1-4)
   */
  private discardCardFromHand(player: typeof P1 | typeof P2, slot: number) {
    const playerState = this.state[player];

    // Get card from hand
    const card = playerState.hand.get(slot);

    if (card) {
      // Send visual move FIRST (before removing from hand)
      const movingCardId = card.number || "";
      this.broadcastUIEffectMoveCard(
        player,
        `hand-${slot}`,
        "trash",
        movingCardId
      );

      // Add to trash pile
      playerState.trash.push(card);

      // Remove from hand state
      playerState.hand.delete(slot);

      // Update UI values for both players (includes hand_cards sync)
      playerState.trashCount = playerState.trash.length;
      this.broadcastStateValues();
    }
  }

  /**
   * Send server command to specific player
   * @param player - Target player (p1 or p2)
   * @param command - Command to send
   */
  private sendServerCommand(player: "p1" | "p2", command: any) {
    // Record to history
    this.history.push({
      type: "serverCommand",
      player,
      command,
      timestamp: Date.now(),
    });

    // Emit event for gateway to forward to client
    this.emit("serverCommand", {
      battleId: this.id,
      playerId: this.client[player],
      command,
    });
  }

  /**
   * Send command to both players
   * @param command - Command to broadcast
   */
  private broadcastCommand(command: any) {
    this.sendServerCommand("p1", command);
    this.sendServerCommand("p2", command);
  }

  /**
   * Declare winner and end battle
   * @param winner - Winning player
   * @param loser - Losing player
   * @param reason - Reason for victory
   */
  private declareWinner(
    winner: typeof P1 | typeof P2,
    loser: typeof P1 | typeof P2,
    reason: string
  ) {
    console.log(`[BattleServer ${this.id}] ${winner} wins! Reason: ${reason}`);

    // Record to history
    this.history.push({
      type: "battleEnd",
      winner,
      loser,
      reason,
      timestamp: Date.now(),
    });

    // Send victory message to winner
    this.broadcastDialog(winner, "System", `Victory! ${reason}`);

    // Send defeat message to loser
    this.broadcastDialog(loser, "System", `Defeat! ${reason}`);

    // Disband battle
    this.disband(`${winner} wins - ${reason}`);
  }

  /**
   * Send prompt to player and wait for response
   * @param player - Target player
   * @param question - Question to ask
   * @param buttons - Array of button labels
   * @returns Promise that resolves with answer index
   */
  private sendPrompt(
    player: typeof P1 | typeof P2,
    question: string,
    buttons: string[]
  ): Promise<string> {
    return new Promise((resolve) => {
      const commandId = this.generateCommandId();
      const command = `prompt|${commandId}|${player}|${question}|${buttons.join(
        "|"
      )}`;

      // Register pending command
      this.pendingCommands.set(commandId, {
        type: "prompt",
        player,
        data: { question, buttons },
        resolve,
      });

      // Send command
      this.sendServerCommand(player, command);
    });
  }

  /**
   * Send pick command to player and wait for response
   * @param player - Target player
   * @param question - Question to ask
   * @param skipable - Whether player can skip (0 or 1)
   * @param sources - Array of source positions (e.g., ["hand-1", "hand-3"])
   * @returns Promise that resolves with selected source or empty string if skipped
   */
  private sendPick(
    player: typeof P1 | typeof P2,
    question: string,
    skipable: 0 | 1,
    sources: string[]
  ): Promise<string> {
    return new Promise((resolve) => {
      const commandId = this.generateCommandId();
      const command = `pick|${commandId}|${player}|${question}|${skipable}|${sources.join(
        "|"
      )}`;

      // Register pending command
      this.pendingCommands.set(commandId, {
        type: "pick",
        player,
        data: { question, skipable, sources },
        resolve,
      });

      // Send command
      this.sendServerCommand(player, command);
    });
  }

  /**
   * Send attack command to both players and wait for both responses
   * @returns Promise that resolves with object containing both attacks
   */
  private sendAttackCommand(): Promise<{
    p1: "c" | "t" | "x";
    p2: "c" | "t" | "x";
  }> {
    return new Promise((resolve) => {
      const commandId = this.generateCommandId();
      const command = `attack|${commandId}`;

      // Register pending command (no specific player, both need to respond)
      this.pendingCommands.set(commandId, {
        type: "attack",
        player: P1, // Dummy value, we check both players
        data: { attacks: {} },
        resolve: (attacks: string) => resolve(JSON.parse(attacks)),
      });

      // Send command to both players
      this.sendServerCommand(P1, command);
      this.sendServerCommand(P2, command);
    });
  }

  /**
   * Switch turn between players
   * If current is null, randomly selects first player
   * Updates this.currentTurn and this.idleTurn state properties
   */
  private switchTurn(current: typeof P1 | typeof P2 | null = null): void {
    if (!current) {
      // Random first turn
      if (DEBUG__LOCK_FIRST_TURN) {
        this.currentTurn = DEBUG__LOCK_FIRST_TURN;
      } else {
        this.currentTurn = Math.random() < 0.5 ? P1 : P2;
      }
    } else {
      // Switch turns
      this.currentTurn = current === P1 ? P2 : P1;
    }
    this.idleTurn = this.currentTurn === P1 ? P2 : P1;

    // Also set values state
    this.state.p1.isTurn = this.currentTurn === P1;
    this.state.p1.isIdle = this.currentTurn !== P1;
    this.state.p2.isTurn = this.currentTurn === P2;
    this.state.p2.isIdle = this.currentTurn !== P2;
  }

  private async battleDrawingPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const P_TURN_DATA = this.players[turn];
    const playerValues = this.state[turn];

    // Send all values to both player
    playerValues.phase = "Drawing Cards";
    this.broadcastStateValues();

    this.sendServerCommand(
      idle,
      `ui|${this.generateCommandId()}|wait|${idle}|Please wait for ${
        P_TURN_DATA.name
      } preparation phase`
    );

    // Find empty hand slots (1-4) and draw cards
    const handState = this.state[turn].hand;
    const deckState = this.state[turn].deck;
    const activeState = this.state[turn].active;

    for (let slot = 1; slot <= 4; slot++) {
      // Stop if deck is empty
      if (deckState.length === 0) {
        this.broadcastDialog(
          turn,
          "System",
          "Deck is empty! Cannot draw more cards."
        );
        break;
      }

      // Check if slot is empty
      if (!handState.has(slot)) {
        this.drawCardToHand(turn, slot);
      }
    }

    // Check for automatic loss:
    // - Cannot draw cards (deck empty)
    // - No Digimon in hand (cannot select active)
    // - No active Digimon (cannot fight)
    const hasDigimonInHand = Array.from(handState.values()).some(
      (card) => card.type === "digimon"
    );

    if (
      deckState.length === 0 &&
      !hasDigimonInHand &&
      activeState.length === 0
    ) {
      this.declareWinner(idle, turn, "Opponent has no Digimon to fight with!");
      return;
    }

    // Check if hand has any digimon cards
    const hasDigimon = Array.from(handState.values()).some(
      (card) => card.type === "digimon"
    );

    // If no digimon in hand, force redraw
    if (!hasDigimon) {
      this.broadcastDialog(
        turn,
        "System",
        "No Digimon in hand! You must redraw."
      );

      // Discard all hand cards to trash
      for (const slot of Array.from(handState.keys())) {
        this.discardCardFromHand(turn, slot);
      }

      // Draw again (recursive call)
      await this.battleDrawingPhase();
      return;
    }

    if (DEBUG__HALT_AFTER_DRAW_CARD) {
      // But first, send state update so UI can show the drawn cards
      this.broadcastStateValues();
      console.log(
        `[BattleServer ${this.id}] Battle halted after drawing for UI debugging`
      );
      return;
    }

    // Send prompt to ask if player wants to redraw
    const answerIndex = await this.sendPrompt(
      turn,
      "Are you content with your hand?",
      ["Redraw", "Keep"]
    );

    if (answerIndex === "1") {
      // Redraw - discard hand to trash and draw new cards
      console.log(`[BattleServer ${this.id}] ${turn} chose to redraw`);

      // Discard all hand cards to trash
      for (const slot of Array.from(handState.keys())) {
        this.discardCardFromHand(turn, slot);
      }

      // Draw again (recursive call)
      await this.battleDrawingPhase();
    } else {
      // Keep - proceed to next phase
      console.log(`[BattleServer ${this.id}] ${turn} chose to keep hand`);
      await this.battleSelectDigimonPhase();
    }
  }

  private async battleSelectDigimonPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const activeState = this.state[turn].active;
    const handState = this.state[turn].hand;
    const playerValues = this.state[turn];

    // If already has active digimon, skip to next phase
    if (activeState.length > 0) {
      console.log(
        `[BattleServer ${this.id}] ${turn} already has active Digimon, skipping selection`
      );
      await this.battleDigivolvePhase();
      return;
    }

    // Send all values to both player
    playerValues.phase = "Select Digimon";
    this.broadcastStateValues();

    // Scan hand for digimon cards (only valid hand slots 1-4)
    const digimonSources: string[] = [];

    for (const [slot, card] of Array.from(handState)) {
      if (slot >= 1 && slot <= 4 && card.type === "digimon") {
        digimonSources.push(`hand-${slot}`);
      }
    }

    // Sort by hand slot position (hand-1, hand-2, hand-3, hand-4)
    digimonSources.sort((a, b) => {
      const slotA = parseInt(a.split("-")[1]!);
      const slotB = parseInt(b.split("-")[1]!);
      return slotA - slotB;
    });

    const selectedSource = await this.sendPick(
      turn,
      "Select your Active Digimon",
      0,
      digimonSources
    );

    // Parse slot number from source (e.g., "hand-1" -> 1)
    const selectedSlot = parseInt(selectedSource.split("-")[1]!);
    const selectedCard = handState.get(selectedSlot);

    if (!selectedCard) {
      console.error(
        `[BattleServer ${this.id}] Invalid selection: ${selectedSource}`
      );
      return;
    }

    // Check for Armor Digivolution opportunity
    const armorState = this.state[turn].armors;
    const isPartner = isPartnerCard(selectedCard.number);

    // Find the armor assigned to this partner (each partner has at most 1 armor)
    let partnerArmorCard: CardData | null = null;
    let partnerArmorSlot: string | null = null;

    if (isPartner) {
      const possibleArmors = getPartnerArmors(selectedCard.number);
      for (const [slot, armorCard] of armorState) {
        if (possibleArmors.includes(armorCard.number)) {
          partnerArmorCard = armorCard;
          partnerArmorSlot = slot;
          break;
        }
      }
    }

    let armorDigivolved = false;

    if (partnerArmorCard && partnerArmorSlot !== null) {
      // Offer armor digivolution
      playerValues.phase = "Armor Digivolution";
      this.broadcastStateValues();

      const armorAnswer = await this.sendPrompt(
        turn,
        `${selectedCard.name} can Armor Digivolve to ${partnerArmorCard.name}! Proceed?`,
        ["No, stay as Rookie", "Yes, Armor Digivolve"]
      );

      if (armorAnswer === "2") {
        // Armor digivolution accepted
        console.log(
          `[BattleServer ${this.id}] ${turn} accepted Armor Digivolution to ${partnerArmorCard.name}`
        );

        // Remove armor from armor slot
        armorState.delete(partnerArmorSlot);

        // Send visual move command for partner to active
        const movingCardId = selectedCard.number || "";
        this.broadcastUIEffectMoveCard(
          turn,
          `hand-${selectedSlot}`,
          "active",
          movingCardId
        );

        // Move partner from hand to active
        activeState.push(selectedCard);
        handState.delete(selectedSlot);

        // Stack armor on top
        activeState.push(partnerArmorCard);

        // Apply stats from armor using helper (Armor level has no penalty)
        this.state[turn].setActiveCard(partnerArmorCard);

        this.broadcastStateValues();

        armorDigivolved = true;

        // Skip confirmation, go directly to DP phase
        await this.battleDigivolvePhase();
        return;
      }
    }

    // If no armor digivolution, continue with normal flow
    if (!armorDigivolved) {
      // Send visual move command FIRST (before state update) so client can animate while card still visible
      const movingCardId = selectedCard.number || "";
      this.broadcastUIEffectMoveCard(
        turn,
        `hand-${selectedSlot}`,
        "active",
        movingCardId
      );

      // Move card from hand to active slot
      activeState.push(selectedCard);
      handState.delete(selectedSlot);

      // Apply penalty modifiers based on level (C = half, U = quarter) using helper
      this.state[turn].setActiveCard(selectedCard);

      // Set base snapshot to current values (these are the new base stats with penalties)
      this.state[turn].snapshotBaseStats();

      // Broadcast state values AFTER animation command (hand_cards sync with slot removed)
      this.broadcastStateValues();

      // Ask for confirmation
      const confirmAnswer = await this.sendPrompt(
        turn,
        `Confirm ${selectedCard.name} as Active Digimon?`,
        ["No, choose again", "Yes, confirm"]
      );

      if (confirmAnswer === "1") {
        // Revert state - move card back to hand
        console.log(
          `[BattleServer ${this.id}] ${turn} cancelled selection, reverting`
        );

        // Send visual move FIRST (before state update)
        const movingCardId = selectedCard.number || "";
        this.broadcastUIEffectMoveCard(
          turn,
          "active",
          `hand-${selectedSlot}`,
          movingCardId
        );

        handState.set(selectedSlot, selectedCard);
        activeState.pop();

        // Reset active digimon using helper
        this.state[turn].activeDigimon = ActiveDigimonValue.empty();

        // Broadcast state values (includes hand_cards sync and cleared active stats)
        this.broadcastStateValues();

        // Retry selection
        await this.battleSelectDigimonPhase();
      } else {
        // Confirmed - proceed to next phase
        console.log(
          `[BattleServer ${this.id}] ${turn} confirmed ${selectedCard.name} as Active Digimon`
        );
        await this.battleDigivolvePhase();
      }
    }
  }

  private async battleDigivolvePhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const totalDp = playerValues.dpTotal;

    // Step 1: Add cards to DP pile if not full (max 8 slots)
    if (dpState.length < 8) {
      // Check for any digimon cards in hand that can be added to DP
      const handCards: string[] = [];
      for (const [slot, card] of handState) {
        if (slot >= 1 && slot <= 4 && card.type === "digimon") {
          handCards.push(`hand-${slot}`);
        }
      }

      // Sort by hand slot position
      handCards.sort((a, b) => {
        const slotA = parseInt(a.split("-")[1]!);
        const slotB = parseInt(b.split("-")[1]!);
        return slotA - slotB;
      });

      if (handCards.length > 0) {
        // Update phase
        playerValues.phase = "Digivolution: Select DP Card";
        this.broadcastStateValues();

        const dpAnswer = await this.sendPick(
          turn,
          `Add card to DP pile? (${dpState.length}/8, Total: ${totalDp})`,
          1, // Skipable
          handCards
        );

        // If player chose to add card to DP
        if (dpAnswer) {
          const dpSlot = parseInt(dpAnswer.split("-")[1]!);
          const dpCard = handState.get(dpSlot);

          if (dpCard) {
            // Send visual move FIRST (before removing from hand)
            const movingCardId = dpCard.number || "";
            this.broadcastUIEffectMoveCard(
              turn,
              `hand-${dpSlot}`,
              "dp",
              movingCardId
            );

            // Add to DP pile
            dpState.push(dpCard);
            handState.delete(dpSlot);

            // Update DP values (cap at 90)
            playerValues.dpTotal = Math.min(
              playerValues.dpTotal + dpCard.dpb,
              90
            );
            playerValues.dpCount = dpState.length;

            // Send updated values (includes hand_cards sync)
            this.broadcastStateValues();
          }
        }
      }
    }

    // Check if active digimon is Armor level - cannot naturally digivolve further
    const currentActiveDigimon = activeState[activeState.length - 1];
    if (currentActiveDigimon && currentActiveDigimon.level === "A") {
      // Armor level cannot digivolve further (will be implemented with digivolve option cards later)
      console.log(
        `[BattleServer ${this.id}] ${turn} has Armor level, skipping natural digivolution`
      );
      await this.battleEndPreparationPhase();
      return;
    }

    // Step 2: Check if can digivolve (has active digimon and enough DP)
    if (activeState.length > 0) {
      const currentTotalDp = Math.min(
        dpState.reduce((sum, card) => sum + card.dpb, 0),
        90
      );
      const currentDigimon = activeState[activeState.length - 1]; // Top card in stack

      if (!currentDigimon) {
        console.error("Active state has length but no digimon found");
        return;
      }

      const currentLevel = currentDigimon.level;
      const currentSpecialty = currentDigimon.specialty;

      // Level hierarchy: Rookie (R) < Champion (C) < Ultimate (U) < Mega (M)
      const levelOrder = { R: 1, C: 2, U: 3, M: 4 };
      const currentLevelValue =
        levelOrder[currentLevel as keyof typeof levelOrder] || 0;

      // Find digimon cards in hand that player can digivolve to
      const digivolvableCards: string[] = [];
      for (const [slot, card] of Array.from(handState)) {
        const cardLevelValue =
          levelOrder[card.level as keyof typeof levelOrder] || 0;

        if (
          slot >= 1 &&
          slot <= 4 &&
          card.type === "digimon" &&
          currentTotalDp >= card.dpr &&
          cardLevelValue === currentLevelValue + 1 && // Must digivolve exactly ONE level up (R→C, C→U, U→M)
          card.specialty === currentSpecialty // Must match specialty
        ) {
          digivolvableCards.push(`hand-${slot}`);
        }
      }

      // Sort by hand slot position
      digivolvableCards.sort((a, b) => {
        const slotA = parseInt(a.split("-")[1]!);
        const slotB = parseInt(b.split("-")[1]!);
        return slotA - slotB;
      });

      // Offer digivolution if possible
      if (digivolvableCards.length > 0) {
        // Update phase
        playerValues.phase = "Digivolution: Digivolve To";
        this.broadcastStateValues();

        const digivolveAnswer = await this.sendPick(
          turn,
          `Digivolve? (DP: ${currentTotalDp})`,
          1, // Skipable
          digivolvableCards
        );

        if (digivolveAnswer) {
          const evolveSlot = parseInt(digivolveAnswer.split("-")[1]!);
          const evolveCard = handState.get(evolveSlot);

          if (evolveCard) {
            // Send visual move FIRST (before removing from hand)
            const movingCardId = evolveCard.number || "";
            this.broadcastUIEffectMoveCard(
              turn,
              `hand-${evolveSlot}`,
              "active",
              movingCardId
            );

            // Stack new digimon on top of active
            activeState.push(evolveCard);
            handState.delete(evolveSlot);

            // Update stats using helper - penalty is based on ORIGINAL digimon level, not evolved form
            // The first card in the active stack is the original digimon
            const originalLevel = activeState[0]!.level;
            // Don't update a_penalty - it stays the same as when originally selected
            this.state[turn].setActiveCard(
              evolveCard,
              (value) =>
                PlayerBattleStateServer.applyPenaltyModifier(
                  value,
                  originalLevel
                ), // Use original level for penalty
              () => PlayerBattleStateServer.getPenaltyType(originalLevel) // Use original level for penalty type
            );

            // Set base snapshot to current values (these are the new base stats with penalties from original level)
            this.state[turn].snapshotBaseStats();

            // Broadcast state values (includes hand_cards sync and updated active stats)
            this.broadcastStateValues();
          }
        }
      }
    }

    // Step 3: Handle digivolve option cards
    await this.handleDigivolveOptionCards();

    // Proceed to next phase
    await this.battleEndPreparationPhase();
  }

  /**
   * Handle digivolve option cards (Card IDs 293-300)
   * Each card has specific requirements and effects
   */
  private async handleDigivolveOptionCards() {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    // Check if player has active digimon (required for most digivolve options)
    if (activeState.length === 0) {
      return; // No active digimon, skip digivolve options
    }

    const currentActiveDigimon = activeState[activeState.length - 1]!;
    const currentLevel = currentActiveDigimon.level;
    const currentSpecialty = currentActiveDigimon.specialty;
    const currentTotalDp = Math.min(
      dpState.reduce((sum, card) => sum + card.dpb, 0),
      90
    );

    // Level hierarchy for validation
    const levelOrder = { R: 1, C: 2, U: 3, M: 4, A: 0 };

    // Process each digivolve option card in hand
    let continueChecking = true;
    while (continueChecking) {
      // Find available digivolve option cards
      const digivolveOptions: Array<{ slot: number; card: typeof currentActiveDigimon; cardId: string }> = [];

      for (const [slot, card] of Array.from(handState)) {
        if (slot >= 1 && slot <= 4 && isDigivolveOptionCard(card.number)) {
          const cardId = card.number;

          // Validate card-specific requirements
          let isValid = false;

          switch (cardId) {
            case "293": // Download Digivolve - no restrictions
              isValid = true;
              break;

            case "294": // ArmorCrush Digivolve - only from Armor
              isValid = currentLevel === "A";
              break;

            case "295": // Special Digivolve - not from Ultimate
              isValid = currentLevel !== "U";
              break;

            case "296": // Mutant Digivolve - always valid if has active
              isValid = true;
              break;

            case "297": // Warp Digivolve - only from Rookie
              isValid = currentLevel === "R";
              break;

            case "298": // De-Armor Digivolve - only from Armor
              isValid = currentLevel === "A" && isArmorCard(currentActiveDigimon.number);
              break;

            case "299": // Speed Digivolve - not from Ultimate
              isValid = currentLevel !== "U";
              break;

            case "300": // Digi-devolve - only if active pile > 1
              isValid = activeState.length > 1;
              break;
          }

          if (isValid) {
            digivolveOptions.push({ slot, card, cardId });
          }
        }
      }

      // If no valid digivolve options, exit
      if (digivolveOptions.length === 0) {
        continueChecking = false;
        break;
      }

      // Update phase and ask player to choose
      playerValues.phase = "Digivolution: Option Cards";
      this.broadcastStateValues();

      const optionSlots = digivolveOptions.map(opt => `hand-${opt.slot}`);
      const optionAnswer = await this.sendPick(
        turn,
        `Use Digivolve Option Card? (DP: ${currentTotalDp})`,
        1, // Skipable
        optionSlots
      );

      // If player skipped, exit
      if (!optionAnswer) {
        continueChecking = false;
        break;
      }

      // Get selected option card
      const selectedSlot = parseInt(optionAnswer.split("-")[1]!);
      const selectedOption = digivolveOptions.find(opt => opt.slot === selectedSlot);

      if (!selectedOption) {
        continueChecking = false;
        break;
      }

      // Execute the appropriate digivolve logic based on card ID
      const executed = await this.executeDigivolveOption(selectedOption.cardId, selectedSlot);

      // If execution failed or card was used, re-check for more options
      if (!executed) {
        continueChecking = false;
      }
      // Continue loop to check for more digivolve option cards
    }
  }

  /**
   * Execute a specific digivolve option card effect
   * Returns true if the card was successfully used
   */
  private async executeDigivolveOption(cardId: string, optionCardSlot: number): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const optionCard = handState.get(optionCardSlot);
    if (!optionCard) return false;

    const currentActiveDigimon = activeState[activeState.length - 1];
    if (!currentActiveDigimon) return false;

    const currentLevel = currentActiveDigimon.level;
    const currentSpecialty = currentActiveDigimon.specialty;
    const currentTotalDp = Math.min(
      dpState.reduce((sum, card) => sum + card.dpb, 0),
      90
    );

    const levelOrder = { R: 1, C: 2, U: 3, M: 4, A: 0 };

    switch (cardId) {
      case "293": // Download Digivolve
        return await this.executeDownloadDigivolve(optionCardSlot, currentTotalDp);

      case "294": // ArmorCrush Digivolve
        return await this.executeArmorCrushDigivolve(optionCardSlot, currentTotalDp, currentSpecialty);

      case "295": // Special Digivolve
        return await this.executeSpecialDigivolve(optionCardSlot, currentTotalDp, currentLevel, levelOrder);

      case "296": // Mutant Digivolve
        return await this.executeMutantDigivolve(optionCardSlot, currentTotalDp, currentLevel, currentSpecialty, levelOrder);

      case "297": // Warp Digivolve
        return await this.executeWarpDigivolve(optionCardSlot, currentTotalDp, currentSpecialty);

      case "298": // De-Armor Digivolve
        return await this.executeDeArmorDigivolve(optionCardSlot);

      case "299": // Speed Digivolve
        return await this.executeSpeedDigivolve(optionCardSlot, currentLevel, currentSpecialty, levelOrder);

      case "300": // Digi-devolve
        return await this.executeDigiDevolve(optionCardSlot);

      default:
        console.error(`Unknown digivolve option card ID: ${cardId}`);
        return false;
    }
  }

  /**
   * Card 293: Download Digivolve
   * - Can digivolve into any digimon regardless of level, DP, and specialty
   * - Removes penalty
   * - Discards all current active digimon
   * - Keeps DP cards
   */
  private async executeDownloadDigivolve(optionCardSlot: number, currentTotalDp: number): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    // Find all digimon cards in hand (no restrictions)
    const digivolvableCards: string[] = [];
    for (const [slot, card] of Array.from(handState)) {
      if (slot >= 1 && slot <= 4 && card.type === "digimon") {
        digivolvableCards.push(`hand-${slot}`);
      }
    }

    if (digivolvableCards.length === 0) {
      console.log(`[BattleServer ${this.id}] No digimon cards in hand for Download Digivolve`);
      return false;
    }

    // Sort by hand slot
    digivolvableCards.sort((a, b) => {
      const slotA = parseInt(a.split("-")[1]!);
      const slotB = parseInt(b.split("-")[1]!);
      return slotA - slotB;
    });

    // Ask player to select target digimon
    playerValues.phase = "Digivolution: Download Digivolve";
    this.broadcastStateValues();

    const targetAnswer = await this.sendPick(
      turn,
      `Download Digivolve to? (No restrictions)`,
      0, // Not skipable - already committed by using the option card
      digivolvableCards
    );

    if (!targetAnswer) return false;

    const targetSlot = parseInt(targetAnswer.split("-")[1]!);
    const targetCard = handState.get(targetSlot);
    const optionCard = handState.get(optionCardSlot);

    if (!targetCard || !optionCard) return false;

    // Send visual move for option card to discard
    this.broadcastUIEffectMoveCard(
      turn,
      `hand-${optionCardSlot}`,
      "discard",
      optionCard.number || ""
    );

    // Send visual move for target card to active
    this.broadcastUIEffectMoveCard(
      turn,
      `hand-${targetSlot}`,
      "active",
      targetCard.number || ""
    );

    // Discard option card
    handState.delete(optionCardSlot);

    // Clear all active digimon
    activeState.length = 0;

    // Add new digimon with NO penalty (using identity function)
    activeState.push(targetCard);
    handState.delete(targetSlot);

    // Set active stats without penalty
    this.state[turn].setActiveCard(
      targetCard,
      (value) => value, // No penalty modifier
      () => null // No penalty type
    );

    // Set base snapshot
    this.state[turn].snapshotBaseStats();

    // Broadcast state
    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used Download Digivolve to ${targetCard.name}`);
    return true;
  }

  /**
   * Card 294: ArmorCrush Digivolve
   * - Only works if current active digimon is Armor level
   * - Can digivolve into Champion or Ultimate
   * - Removes penalty
   * - Needs same specialty
   * - DP is required
   * - Discards DP cards
   */
  private async executeArmorCrushDigivolve(optionCardSlot: number, currentTotalDp: number, currentSpecialty: string): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    // Find C or U digimon with same specialty and sufficient DP
    const digivolvableCards: string[] = [];
    for (const [slot, card] of Array.from(handState)) {
      if (
        slot >= 1 &&
        slot <= 4 &&
        card.type === "digimon" &&
        (card.level === "C" || card.level === "U") &&
        card.specialty === currentSpecialty &&
        currentTotalDp >= card.dpr
      ) {
        digivolvableCards.push(`hand-${slot}`);
      }
    }

    if (digivolvableCards.length === 0) {
      console.log(`[BattleServer ${this.id}] No valid targets for ArmorCrush Digivolve`);
      return false;
    }

    // Sort by hand slot
    digivolvableCards.sort((a, b) => {
      const slotA = parseInt(a.split("-")[1]!);
      const slotB = parseInt(b.split("-")[1]!);
      return slotA - slotB;
    });

    // Ask player to select target
    playerValues.phase = "Digivolution: ArmorCrush";
    this.broadcastStateValues();

    const targetAnswer = await this.sendPick(
      turn,
      `ArmorCrush Digivolve to? (DP: ${currentTotalDp})`,
      0,
      digivolvableCards
    );

    if (!targetAnswer) return false;

    const targetSlot = parseInt(targetAnswer.split("-")[1]!);
    const targetCard = handState.get(targetSlot);
    const optionCard = handState.get(optionCardSlot);

    if (!targetCard || !optionCard) return false;

    // Send visual moves
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");
    this.broadcastUIEffectMoveCard(turn, `hand-${targetSlot}`, "active", targetCard.number || "");

    // Discard option card and DP cards
    handState.delete(optionCardSlot);
    dpState.length = 0;

    // Clear active and add new digimon with no penalty
    activeState.length = 0;
    activeState.push(targetCard);
    handState.delete(targetSlot);

    // Set stats without penalty
    this.state[turn].setActiveCard(targetCard, (value) => value, () => null);
    this.state[turn].snapshotBaseStats();

    // Update DP values
    playerValues.dpTotal = 0;
    playerValues.dpCount = 0;

    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used ArmorCrush Digivolve to ${targetCard.name}`);
    return true;
  }

  /**
   * Card 295: Special Digivolve
   * - Only works if current active digimon is not Ultimate
   * - Digivolve into one level higher
   * - Removes penalty
   * - No specialty check
   * - DP required - 20
   * - Discards all DP cards
   */
  private async executeSpecialDigivolve(optionCardSlot: number, currentTotalDp: number, currentLevel: string, levelOrder: Record<string, number>): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const currentLevelValue = levelOrder[currentLevel as keyof typeof levelOrder] || 0;
    const targetLevelValue = currentLevelValue + 1;

    // Find digimon one level higher with (DP - 20) requirement, no specialty check
    const digivolvableCards: string[] = [];
    for (const [slot, card] of Array.from(handState)) {
      const cardLevelValue = levelOrder[card.level as keyof typeof levelOrder] || 0;
      if (
        slot >= 1 &&
        slot <= 4 &&
        card.type === "digimon" &&
        cardLevelValue === targetLevelValue &&
        currentTotalDp >= (card.dpr - 20)
      ) {
        digivolvableCards.push(`hand-${slot}`);
      }
    }

    if (digivolvableCards.length === 0) {
      console.log(`[BattleServer ${this.id}] No valid targets for Special Digivolve`);
      return false;
    }

    digivolvableCards.sort((a, b) => parseInt(a.split("-")[1]!) - parseInt(b.split("-")[1]!));

    playerValues.phase = "Digivolution: Special Digivolve";
    this.broadcastStateValues();

    const targetAnswer = await this.sendPick(
      turn,
      `Special Digivolve to? (DP-20: ${currentTotalDp})`,
      0,
      digivolvableCards
    );

    if (!targetAnswer) return false;

    const targetSlot = parseInt(targetAnswer.split("-")[1]!);
    const targetCard = handState.get(targetSlot);
    const optionCard = handState.get(optionCardSlot);

    if (!targetCard || !optionCard) return false;

    // Send visual moves
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");
    this.broadcastUIEffectMoveCard(turn, `hand-${targetSlot}`, "active", targetCard.number || "");

    // Discard option card and DP cards
    handState.delete(optionCardSlot);
    dpState.length = 0;

    // Clear active and add new digimon with no penalty
    activeState.length = 0;
    activeState.push(targetCard);
    handState.delete(targetSlot);

    this.state[turn].setActiveCard(targetCard, (value) => value, () => null);
    this.state[turn].snapshotBaseStats();

    playerValues.dpTotal = 0;
    playerValues.dpCount = 0;

    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used Special Digivolve to ${targetCard.name}`);
    return true;
  }

  /**
   * Card 296: Mutant Digivolve
   * - Digivolve into same level digimon
   * - Removes penalty
   * - DP required
   * - Must have same specialty
   * - Discards DP cards
   * - Discards top current active digimon
   */
  private async executeMutantDigivolve(optionCardSlot: number, currentTotalDp: number, currentLevel: string, currentSpecialty: string, levelOrder: Record<string, number>): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const currentLevelValue = levelOrder[currentLevel as keyof typeof levelOrder] || 0;

    // Find same level digimon with same specialty
    const digivolvableCards: string[] = [];
    for (const [slot, card] of Array.from(handState)) {
      const cardLevelValue = levelOrder[card.level as keyof typeof levelOrder] || 0;
      if (
        slot >= 1 &&
        slot <= 4 &&
        card.type === "digimon" &&
        cardLevelValue === currentLevelValue &&
        card.specialty === currentSpecialty &&
        currentTotalDp >= card.dpr
      ) {
        digivolvableCards.push(`hand-${slot}`);
      }
    }

    if (digivolvableCards.length === 0) {
      console.log(`[BattleServer ${this.id}] No valid targets for Mutant Digivolve`);
      return false;
    }

    digivolvableCards.sort((a, b) => parseInt(a.split("-")[1]!) - parseInt(b.split("-")[1]!));

    playerValues.phase = "Digivolution: Mutant Digivolve";
    this.broadcastStateValues();

    const targetAnswer = await this.sendPick(
      turn,
      `Mutant Digivolve to? (DP: ${currentTotalDp})`,
      0,
      digivolvableCards
    );

    if (!targetAnswer) return false;

    const targetSlot = parseInt(targetAnswer.split("-")[1]!);
    const targetCard = handState.get(targetSlot);
    const optionCard = handState.get(optionCardSlot);

    if (!targetCard || !optionCard) return false;

    // Send visual moves
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");
    this.broadcastUIEffectMoveCard(turn, `hand-${targetSlot}`, "active", targetCard.number || "");

    // Discard option card, DP cards, and top active digimon
    handState.delete(optionCardSlot);
    dpState.length = 0;
    activeState.pop(); // Remove top active digimon

    // Add new digimon with no penalty
    activeState.push(targetCard);
    handState.delete(targetSlot);

    this.state[turn].setActiveCard(targetCard, (value) => value, () => null);
    this.state[turn].snapshotBaseStats();

    playerValues.dpTotal = 0;
    playerValues.dpCount = 0;

    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used Mutant Digivolve to ${targetCard.name}`);
    return true;
  }

  /**
   * Card 297: Warp Digivolve
   * - Only works if current active digimon is Rookie
   * - DP required
   * - Must have same specialty
   * - Discards current active digimon
   * - Discards DP cards
   */
  private async executeWarpDigivolve(optionCardSlot: number, currentTotalDp: number, currentSpecialty: string): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const dpState = this.state[turn].dp;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    // Find any digimon with same specialty and sufficient DP
    const digivolvableCards: string[] = [];
    for (const [slot, card] of Array.from(handState)) {
      if (
        slot >= 1 &&
        slot <= 4 &&
        card.type === "digimon" &&
        card.specialty === currentSpecialty &&
        currentTotalDp >= card.dpr
      ) {
        digivolvableCards.push(`hand-${slot}`);
      }
    }

    if (digivolvableCards.length === 0) {
      console.log(`[BattleServer ${this.id}] No valid targets for Warp Digivolve`);
      return false;
    }

    digivolvableCards.sort((a, b) => parseInt(a.split("-")[1]!) - parseInt(b.split("-")[1]!));

    playerValues.phase = "Digivolution: Warp Digivolve";
    this.broadcastStateValues();

    const targetAnswer = await this.sendPick(
      turn,
      `Warp Digivolve to? (DP: ${currentTotalDp})`,
      0,
      digivolvableCards
    );

    if (!targetAnswer) return false;

    const targetSlot = parseInt(targetAnswer.split("-")[1]!);
    const targetCard = handState.get(targetSlot);
    const optionCard = handState.get(optionCardSlot);

    if (!targetCard || !optionCard) return false;

    // Send visual moves
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");
    this.broadcastUIEffectMoveCard(turn, `hand-${targetSlot}`, "active", targetCard.number || "");

    // Discard option card, DP cards, and all active digimon
    handState.delete(optionCardSlot);
    dpState.length = 0;
    activeState.length = 0;

    // Add new digimon (penalty applies based on target level)
    activeState.push(targetCard);
    handState.delete(targetSlot);

    this.state[turn].setActiveCard(targetCard);
    this.state[turn].snapshotBaseStats();

    playerValues.dpTotal = 0;
    playerValues.dpCount = 0;

    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used Warp Digivolve to ${targetCard.name}`);
    return true;
  }

  /**
   * Card 298: De-Armor Digivolve
   * - Only works if current active digimon is Armor
   * - Transforms back from Armor to original Partner Rookie card
   */
  private async executeDeArmorDigivolve(optionCardSlot: number): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const currentArmorCard = activeState[activeState.length - 1];
    if (!currentArmorCard) return false;

    // Get partner card ID for this armor
    const partnerCardId = getPartnerForArmor(currentArmorCard.number);
    if (!partnerCardId) {
      console.log(`[BattleServer ${this.id}] No partner found for armor ${currentArmorCard.number}`);
      return false;
    }

    // Find the partner card - should be in the active stack or we need to get it from MasterCards
    let partnerCard = activeState[0]; // First card should be the original partner

    // Validate it's the correct partner
    if (!partnerCard || partnerCard.number !== partnerCardId) {
      console.log(`[BattleServer ${this.id}] Original partner not found in active stack`);
      return false;
    }

    const optionCard = handState.get(optionCardSlot);
    if (!optionCard) return false;

    // Send visual move for option card
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");

    // Discard option card
    handState.delete(optionCardSlot);

    // Remove armor (keep only the base partner)
    while (activeState.length > 1) {
      activeState.pop();
    }

    // Reset to partner stats with no penalty (Rookie has no penalty)
    this.state[turn].setActiveCard(partnerCard);
    this.state[turn].snapshotBaseStats();

    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used De-Armor Digivolve back to ${partnerCard.name}`);
    return true;
  }

  /**
   * Card 299: Speed Digivolve
   * - Only works if current active digimon is not Ultimate
   * - Digivolve into one level higher
   * - KEEPS penalty (unlike other digivolve options)
   * - Must have same specialty
   * - No DP check required
   */
  private async executeSpeedDigivolve(optionCardSlot: number, currentLevel: string, currentSpecialty: string, levelOrder: Record<string, number>): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const currentLevelValue = levelOrder[currentLevel as keyof typeof levelOrder] || 0;
    const targetLevelValue = currentLevelValue + 1;

    // Find digimon one level higher with same specialty (no DP check)
    const digivolvableCards: string[] = [];
    for (const [slot, card] of Array.from(handState)) {
      const cardLevelValue = levelOrder[card.level as keyof typeof levelOrder] || 0;
      if (
        slot >= 1 &&
        slot <= 4 &&
        card.type === "digimon" &&
        cardLevelValue === targetLevelValue &&
        card.specialty === currentSpecialty
      ) {
        digivolvableCards.push(`hand-${slot}`);
      }
    }

    if (digivolvableCards.length === 0) {
      console.log(`[BattleServer ${this.id}] No valid targets for Speed Digivolve`);
      return false;
    }

    digivolvableCards.sort((a, b) => parseInt(a.split("-")[1]!) - parseInt(b.split("-")[1]!));

    playerValues.phase = "Digivolution: Speed Digivolve";
    this.broadcastStateValues();

    const targetAnswer = await this.sendPick(
      turn,
      `Speed Digivolve to? (No DP cost)`,
      0,
      digivolvableCards
    );

    if (!targetAnswer) return false;

    const targetSlot = parseInt(targetAnswer.split("-")[1]!);
    const targetCard = handState.get(targetSlot);
    const optionCard = handState.get(optionCardSlot);

    if (!targetCard || !optionCard) return false;

    // Send visual moves
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");
    this.broadcastUIEffectMoveCard(turn, `hand-${targetSlot}`, "active", targetCard.number || "");

    // Discard option card
    handState.delete(optionCardSlot);

    // Stack new digimon on top (keeps penalty from original level)
    activeState.push(targetCard);
    handState.delete(targetSlot);

    // Apply penalty based on ORIGINAL digimon level (first in stack)
    const originalLevel = activeState[0]!.level;
    this.state[turn].setActiveCard(
      targetCard,
      (value) => PlayerBattleStateServer.applyPenaltyModifier(value, originalLevel),
      () => PlayerBattleStateServer.getPenaltyType(originalLevel)
    );
    this.state[turn].snapshotBaseStats();

    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] ${turn} used Speed Digivolve to ${targetCard.name} (keeps penalty)`);
    return true;
  }

  /**
   * Card 300: Digi-devolve
   * - Only works if active digimon card pile > 1
   * - Removes top card from active digimon
   * - The previous active digimon HP is doubled
   */
  private async executeDigiDevolve(optionCardSlot: number): Promise<boolean> {
    const turn = this.currentTurn!;
    const handState = this.state[turn].hand;
    const activeState = this.state[turn].active;
    const playerValues = this.state[turn];

    const optionCard = handState.get(optionCardSlot);
    if (!optionCard) return false;

    // Send visual move for option card
    this.broadcastUIEffectMoveCard(turn, `hand-${optionCardSlot}`, "discard", optionCard.number || "");

    // Discard option card
    handState.delete(optionCardSlot);

    // Remove top card from active
    const removedCard = activeState.pop();
    const previousCard = activeState[activeState.length - 1];

    if (!previousCard) return false;

    // Set stats for previous card (with original penalty)
    const originalLevel = activeState[0]!.level;
    this.state[turn].setActiveCard(
      previousCard,
      (value) => PlayerBattleStateServer.applyPenaltyModifier(value, originalLevel),
      () => PlayerBattleStateServer.getPenaltyType(originalLevel)
    );

    // Double the HP
    const doubledHp = playerValues.activeDigimon.hp * 2;
    playerValues.updateActiveStats({ hp: doubledHp });

    this.state[turn].snapshotBaseStats();

    this.broadcastStateValues();

    console.log(
      `[BattleServer ${this.id}] ${turn} used Digi-devolve: removed ${removedCard?.name}, ${previousCard.name} HP doubled to ${doubledHp}`
    );
    return true;
  }

  private async battleEndPreparationPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const idleActiveState = this.state[idle].active;

    // Check if idle player has no active digimon
    if (idleActiveState.length === 0) {
      // Idle player hasn't prepared yet, switch to them
      this.broadcastDialog(
        turn,
        "System",
        `Since ${this.players[idle].name} has no active digimon, ${this.players[idle].name} gets the turn.`
      );

      // Switch turn
      this.switchTurn(turn);

      // Start their preparation phase (drawing cards)
      await this.battleDrawingPhase();
    } else {
      // Both players have active digimon, proceed to battle
      await this.battleSelectAttackPhase();
    }
  }

  private async battleSelectAttackPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;

    // Update phase for both players
    this.state.p1.phase = "Select Attack";
    this.state.p2.phase = "Select Attack";
    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] Both players selecting attacks`);

    // Send attack command to both players and wait for responses
    const attacks = await this.sendAttackCommand();

    // Store selected attacks in state
    this.state.p1.updateActiveFlags({ attack: attacks.p1 });
    this.state.p2.updateActiveFlags({ attack: attacks.p2 });

    console.log(
      `[BattleServer ${this.id}] Attacks selected: P1=${attacks.p1}, P2=${attacks.p2}`
    );

    // Send values update
    this.broadcastStateValues();

    // Proceed to support phase
    await this.battleSelectSupport();
  }

  private async battleSelectSupport() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;

    console.log(
      `[BattleServer ${this.id}] Sequential support selection - ${turn} first, then ${idle}`
    );

    // Turn player selects support first
    this.state[turn].phase = "Select Support";
    this.state[idle].phase = "Wait";
    this.broadcastStateValues();

    let turnConfirmed = false;
    while (!turnConfirmed) {
      const turnHandState = this.state[turn].hand;
      const turnDeckState = this.state[turn].deck;
      const turnOptionCards: string[] = [];

      for (const [slot, card] of turnHandState) {
        if (slot >= 1 && slot <= 4) {
          const isValidSupport =
            card.type === "digimon" ||
            (card.type === "option" && !isDigivolveOptionCard(card.number));
          if (isValidSupport) {
            turnOptionCards.push(`hand-${slot}`);
          }
        }
      }

      turnOptionCards.sort((a, b) => {
        const slotA = parseInt(a.split("-")[1]!);
        const slotB = parseInt(b.split("-")[1]!);
        return slotA - slotB;
      });

      if (turnDeckState.length > 0) {
        turnOptionCards.push("deck");
      }

      let turnSupportCard: CardData | null = null;
      let turnSupportSlot: number | null = null;
      let turnSupportFromDeck = false;

      if (turnOptionCards.length > 0) {
        const turnAnswer = await this.sendPick(
          turn,
          "Select support card (optional)",
          1,
          turnOptionCards
        );

        if (turnAnswer) {
          if (turnAnswer === "deck") {
            turnSupportFromDeck = true;
            turnSupportCard = turnDeckState.shift() || null;
          } else {
            turnSupportSlot = parseInt(turnAnswer.split("-")[1]!);
            turnSupportCard = turnHandState.get(turnSupportSlot) || null;
          }
        }
      }

      // Apply turn player's support
      if (turnSupportCard) {
        if (turnSupportFromDeck) {
          // Face-down support from deck
          this.broadcastUIEffectMoveCard(turn, "deck", "support", "back");
          this.state[turn].support = turnSupportCard;
          this.state[turn].deckCount = turnDeckState.length;
          // Hidden - client shows card back (cardId: null)
          this.state[turn].setSupportCard(turnSupportCard, true);
        } else if (turnSupportSlot) {
          // Face-up support from hand
          const movingCardId = turnSupportCard.number || "";
          this.broadcastUIEffectMoveCard(
            turn,
            `hand-${turnSupportSlot}`,
            "support",
            movingCardId
          );
          this.state[turn].support = turnSupportCard;
          turnHandState.delete(turnSupportSlot);
          // Face-up - client shows card image
          this.state[turn].setSupportCard(turnSupportCard, false);
        }
      }

      this.broadcastStateValues();

      // Ask turn player for confirmation
      if (turnSupportCard) {
        const turnConfirm = await this.sendPrompt(
          turn,
          "Confirm support card?",
          ["Yes", "No"]
        );
        if (turnConfirm === "1") {
          turnConfirmed = true;
        } else {
          // Reset turn player's support
          if (turnSupportFromDeck) {
            turnDeckState.unshift(turnSupportCard);
            this.state[turn].deckCount = turnDeckState.length;
          } else if (turnSupportSlot) {
            turnHandState.set(turnSupportSlot, turnSupportCard);
          }
          this.state[turn].support = null;
          this.state[turn].supportCard = SupportCardValue.empty();
          this.broadcastStateValues();
        }
      } else {
        turnConfirmed = true; // Auto-confirm if no support selected
      }
    }

    // Idle player selects support second (can see turn player's support)
    this.state[turn].phase = "Wait";
    this.state[idle].phase = "Select Support";
    this.broadcastStateValues();

    let idleConfirmed = false;
    while (!idleConfirmed) {
      const idleHandState = this.state[idle].hand;
      const idleDeckState = this.state[idle].deck;
      const idleOptionCards: string[] = [];

      for (const [slot, card] of idleHandState) {
        if (slot >= 1 && slot <= 4) {
          const isValidSupport =
            card.type === "digimon" ||
            (card.type === "option" && !isDigivolveOptionCard(card.number));
          if (isValidSupport) {
            idleOptionCards.push(`hand-${slot}`);
          }
        }
      }

      idleOptionCards.sort((a, b) => {
        const slotA = parseInt(a.split("-")[1]!);
        const slotB = parseInt(b.split("-")[1]!);
        return slotA - slotB;
      });

      if (idleDeckState.length > 0) {
        idleOptionCards.push("deck");
      }

      let idleSupportCard: CardData | null = null;
      let idleSupportSlot: number | null = null;
      let idleSupportFromDeck = false;

      if (idleOptionCards.length > 0) {
        const idleAnswer = await this.sendPick(
          idle,
          "Select support card (optional)",
          1,
          idleOptionCards
        );

        if (idleAnswer) {
          if (idleAnswer === "deck") {
            idleSupportFromDeck = true;
            idleSupportCard = idleDeckState.shift() || null;
          } else {
            idleSupportSlot = parseInt(idleAnswer.split("-")[1]!);
            idleSupportCard = idleHandState.get(idleSupportSlot) || null;
          }
        }
      }

      // Apply idle player's support
      if (idleSupportCard) {
        if (idleSupportFromDeck) {
          // Face-down support from deck
          this.broadcastUIEffectMoveCard(idle, "deck", "support", "back");
          this.state[idle].support = idleSupportCard;
          this.state[idle].deckCount = idleDeckState.length;
          // Hidden - client shows card back (cardId: null)
          this.state[idle].setSupportCard(idleSupportCard, true);
        } else if (idleSupportSlot) {
          // Face-up support from hand
          const movingCardId = idleSupportCard.number || "";
          this.broadcastUIEffectMoveCard(
            idle,
            `hand-${idleSupportSlot}`,
            "support",
            movingCardId
          );
          this.state[idle].support = idleSupportCard;
          idleHandState.delete(idleSupportSlot);
          // Face-up - client shows card image
          this.state[idle].setSupportCard(idleSupportCard, false);
        }
      }

      this.broadcastStateValues();

      // Ask idle player for confirmation
      if (idleSupportCard) {
        const idleConfirm = await this.sendPrompt(
          idle,
          "Confirm support card?",
          ["Yes", "No"]
        );
        if (idleConfirm === "1") {
          idleConfirmed = true;
        } else {
          // Reset idle player's support
          if (idleSupportFromDeck) {
            idleDeckState.unshift(idleSupportCard);
            this.state[idle].deckCount = idleDeckState.length;
          } else if (idleSupportSlot) {
            idleHandState.set(idleSupportSlot, idleSupportCard);
          }
          this.state[idle].support = null;
          this.state[idle].supportCard = SupportCardValue.empty();
          this.broadcastStateValues();
        }
      } else {
        idleConfirmed = true; // Auto-confirm if no support selected
      }
    }

    // Proceed to battle calculation
    await this.battleCalculation();
  }

  /**
   * Create EffectContext from BattleServer state
   * @param player - Player for "own" context
   * @param opponent - Player for "opponent" context
   */
  private createEffectContext(
    player: typeof P1 | typeof P2,
    opponent: typeof P1 | typeof P2
  ): EffectContext {
    const playerValues = this.state[player];
    const opponentValues = this.state[opponent];
    const playerCards = this.state[player];

    const ownContext: PlayerContext = {
      hp: playerValues.activeDigimon.hp,
      c_power: playerValues.activeDigimon.cPower,
      t_power: playerValues.activeDigimon.tPower,
      x_power: playerValues.activeDigimon.xPower,
      selected_attack: playerValues.activeDigimon.attack,
      specialty: playerValues.activeDigimon.specialty,
      level: playerValues.activeDigimon.level,
      dp_count: playerValues.dpCount,
      dp_total: playerValues.dpTotal,
      hand_count: playerCards.hand.size,
      deck_count: playerValues.deckCount,
      trash_count: playerValues.trashCount,
      is_countering: playerValues.activeDigimon.countering,
      is_first_attack: playerValues.activeDigimon.firstAttack,
      is_crashing: playerValues.activeDigimon.crashing,
      is_reviving: playerValues.activeDigimon.reviving,
      is_absorbing: playerValues.activeDigimon.absorbing,
      jamming: playerValues.activeDigimon.jamming,
      support_voided: playerValues.supportCard.voided,
      option_voided: false, // Not implemented yet
    };

    const opponentContext: PlayerContext = {
      hp: opponentValues.activeDigimon.hp,
      c_power: opponentValues.activeDigimon.cPower,
      t_power: opponentValues.activeDigimon.tPower,
      x_power: opponentValues.activeDigimon.xPower,
      selected_attack: opponentValues.activeDigimon.attack,
      specialty: opponentValues.activeDigimon.specialty,
      level: opponentValues.activeDigimon.level,
      dp_count: opponentValues.dpCount,
      dp_total: opponentValues.dpTotal,
      hand_count: this.state[opponent].hand.size,
      deck_count: opponentValues.deckCount,
      trash_count: opponentValues.trashCount,
      is_countering: opponentValues.activeDigimon.countering,
      is_first_attack: opponentValues.activeDigimon.firstAttack,
      is_crashing: opponentValues.activeDigimon.crashing,
      is_reviving: opponentValues.activeDigimon.reviving,
      is_absorbing: opponentValues.activeDigimon.absorbing,
      jamming: opponentValues.activeDigimon.jamming,
      support_voided: opponentValues.supportCard.voided,
      option_voided: false, // Not implemented yet
    };

    return {
      own: ownContext,
      opponent: opponentContext,
      commands: [],
    };
  }

  /**
   * Apply EffectContext changes back to BattleServer state
   * @param context - Modified effect context
   * @param player - Player for "own" context
   * @param opponent - Player for "opponent" context
   */
  private applyEffectContext(
    context: EffectContext,
    player: typeof P1 | typeof P2,
    opponent: typeof P1 | typeof P2
  ) {
    const playerValues = this.state[player];
    const opponentValues = this.state[opponent];

    // Apply own context changes using helper methods

    // TODO: send cue ui that stats changed
    playerValues.updateActiveStats({
      hp: context.own.hp,
      cPower: context.own.c_power,
      tPower: context.own.t_power,
      xPower: context.own.x_power,
      specialty: context.own.specialty as Specialty,
    });

    // TODO: send cue ui that a flag is set
    playerValues.updateActiveFlags({
      attack: context.own.selected_attack,
      countering: context.own.is_countering,
      firstAttack: context.own.is_first_attack,
      crashing: context.own.is_crashing,
      reviving: context.own.is_reviving,
      absorbing: context.own.is_absorbing,
      jamming: context.own.jamming,
    });

    if (context.own.support_voided) {
      playerValues.voidSupport();
    }

    // Apply opponent context changes using helper methods
    // TODO: send cue ui that stats changed
    opponentValues.updateActiveStats({
      hp: context.opponent.hp,
      cPower: context.opponent.c_power,
      tPower: context.opponent.t_power,
      xPower: context.opponent.x_power,
      specialty: context.opponent.specialty as Specialty,
    });

    // TODO: send cue ui that a flag is set
    opponentValues.updateActiveFlags({
      attack: context.opponent.selected_attack,
      countering: context.opponent.is_countering,
      firstAttack: context.opponent.is_first_attack,
      crashing: context.opponent.is_crashing,
      reviving: context.opponent.is_reviving,
      absorbing: context.opponent.is_absorbing,
      jamming: context.opponent.jamming,
    });

    if (context.opponent.support_voided) {
      opponentValues.voidSupport();
    }
  }

  /**
   * Execute all effects in proper priority order
   * 1. Jamming effects (turning player priority)
   * 2. Attack-changing effects (settle final attack)
   * 3. X effects (only if final attack is X)
   * 4. Other support effects (by speed priority)
   */
  private async executeEffects() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const p1Values = this.state.p1;
    const p2Values = this.state.p2;

    console.log(
      `[BattleServer ${this.id}] Executing effects in priority order`
    );

    // STEP 1: Jamming effects - void opponent support effect
    // Turning player has priority if both have jamming
    const p1HasJamming =
      p1Values.activeDigimon.xEffectIsJamming ||
      p1Values.supportCard.effectIsJamming;
    const p2HasJamming =
      p2Values.activeDigimon.xEffectIsJamming ||
      p2Values.supportCard.effectIsJamming;

    if (p1HasJamming || p2HasJamming) {
      if (p1HasJamming && p2HasJamming) {
        // Both jamming - turning player gets priority
        if (turn === P1) {
          // TODO: send cue ui P1 jammed P2 support
          p2Values.voidSupport();
          console.log(
            `[BattleServer ${this.id}] P1 jammed P2's support (both jamming, P1 turn)`
          );
        } else {
          // TODO: send cue ui P2 jammed P1 support
          p1Values.voidSupport();
          console.log(
            `[BattleServer ${this.id}] P2 jammed P1's support (both jamming, P2 turn)`
          );
        }
      } else if (p1HasJamming) {
        // TODO: send cue ui P1 jammed P2 support
        p2Values.voidSupport();
        console.log(`[BattleServer ${this.id}] P1 jammed P2's support effect`);
      } else {
        // TODO: send cue ui P2 jammed P1 support
        p1Values.voidSupport();
        console.log(`[BattleServer ${this.id}] P2 jammed P1's support effect`);
      }
    }

    // Track if any deck needs shuffling after effects
    let p1DeckNeedsShuffle = false;
    let p2DeckNeedsShuffle = false;

    // Reveal support cards before executing effects
    // Now send cardId to client so they can see the card
    if (p1Values.supportCard.faceDown && this.state.p1.support) {
      const actualCard = this.state.p1.support;
      // Reveal the support card (send cardId to client)
      // TODO: send cue ui P1 reveal support card
      this.state.p1.setSupportCard(actualCard, false);
      console.log(
        `[BattleServer ${this.id}] P1 reveals support: ${actualCard.name} - ${
          actualCard.support || "None"
        }`
      );
    }

    if (p2Values.supportCard.faceDown && this.state.p2.support) {
      const actualCard = this.state.p2.support;
      // TODO: send cue ui P2 reveal support card
      // Reveal the support card (send cardId to client)
      this.state.p2.setSupportCard(actualCard, false);
      console.log(
        `[BattleServer ${this.id}] P2 reveals support: ${actualCard.name} - ${
          actualCard.support || "None"
        }`
      );
    }

    // Broadcast revealed support cards to clients
    this.broadcastStateValues();

    // STEP 2: Attack-changing effects (execute by speed, turning player breaks ties)
    // Collect attack-changing effects
    interface EffectEntry {
      player: typeof P1 | typeof P2;
      speed: number;
      isXEffect: boolean;
      effect: string;
      script: string;
    }

    const attackChangingEffects: EffectEntry[] = [];

    // P1 X effect (only if X attack selected)
    if (
      p1Values.activeDigimon.attack === "x" &&
      p1Values.activeDigimon.xEffectChangesAttack &&
      p1Values.activeDigimon.xEffect
    ) {
      attackChangingEffects.push({
        player: P1,
        speed: p1Values.activeDigimon.xEffectSpeed,
        isXEffect: true,
        effect: p1Values.activeDigimon.xEffect,
        script: p1Values.activeDigimon.xEffectScript,
      });
    }

    // P1 support effect
    if (
      p1Values.supportCard.effectChangesAttack &&
      p1Values.supportCard.effect
    ) {
      attackChangingEffects.push({
        player: P1,
        speed: p1Values.supportCard.effectSpeed,
        isXEffect: false,
        effect: p1Values.supportCard.effect,
        script: p1Values.supportCard.effectScript,
      });
    }

    // P2 X effect (only if X attack selected)
    if (
      p2Values.activeDigimon.attack === "x" &&
      p2Values.activeDigimon.xEffectChangesAttack &&
      p2Values.activeDigimon.xEffect
    ) {
      attackChangingEffects.push({
        player: P2,
        speed: p2Values.activeDigimon.xEffectSpeed,
        isXEffect: true,
        effect: p2Values.activeDigimon.xEffect,
        script: p2Values.activeDigimon.xEffectScript,
      });
    }

    // P2 support effect
    if (
      p2Values.supportCard.effectChangesAttack &&
      p2Values.supportCard.effect
    ) {
      attackChangingEffects.push({
        player: P2,
        speed: p2Values.supportCard.effectSpeed,
        isXEffect: false,
        effect: p2Values.supportCard.effect,
        script: p2Values.supportCard.effectScript,
      });
    }

    // Sort by speed (higher first), turning player breaks ties
    attackChangingEffects.sort((a, b) => {
      if (a.speed !== b.speed) return b.speed - a.speed; // Higher speed first
      // Same speed - turning player goes first
      return a.player === turn ? -1 : 1;
    });

    // Execute attack-changing effects
    for (const entry of attackChangingEffects) {
      const playerName = entry.player.toUpperCase();
      const effectType = entry.isXEffect ? "X Effect" : "Support Effect";

      await this.debugPrompt(
        `${playerName} ${effectType}: ${entry.effect} Begin - OK to continue`
      );

      // TODO: send cue ui that revealed attack is changed
      console.log(
        `[BattleServer ${this.id}] Executing attack-changing effect: ${entry.player} speed ${entry.speed} - ${entry.effect}`
      );

      if (entry.script) {
        const opponent = entry.player === P1 ? P2 : P1;
        const context = this.createEffectContext(entry.player, opponent);
        const result = this.effectRunner.execute(entry.script, context);
        this.applyEffectContext(result, entry.player, opponent);

        // Process commands
        for (const command of result.commands) {
          const cmdResult = this.processEffectCommand(command, entry.player);
          if (cmdResult.deckNeedsShuffle) {
            if (entry.player === P1) p1DeckNeedsShuffle = true;
            else p2DeckNeedsShuffle = true;
          }
        }

        // Broadcast state after each effect so client can see changes
        this.broadcastStateValues();
      }

      await this.debugPrompt(
        `${playerName} ${effectType}: ${entry.effect} DONE - OK to continue`
      );
    }

    // STEP 3: X effects (only if final attack is X, excluding attack-changing ones)
    const xEffects: EffectEntry[] = [];

    // P1 X effect (if X attack and not attack-changing)
    if (
      p1Values.activeDigimon.attack === "x" &&
      !p1Values.activeDigimon.xEffectChangesAttack &&
      p1Values.activeDigimon.xEffect
    ) {
      xEffects.push({
        player: P1,
        speed: p1Values.activeDigimon.xEffectSpeed,
        isXEffect: true,
        effect: p1Values.activeDigimon.xEffect,
        script: p1Values.activeDigimon.xEffectScript,
      });
    }

    // P2 X effect (if X attack and not attack-changing)
    if (
      p2Values.activeDigimon.attack === "x" &&
      !p2Values.activeDigimon.xEffectChangesAttack &&
      p2Values.activeDigimon.xEffect
    ) {
      xEffects.push({
        player: P2,
        speed: p2Values.activeDigimon.xEffectSpeed,
        isXEffect: true,
        effect: p2Values.activeDigimon.xEffect,
        script: p2Values.activeDigimon.xEffectScript,
      });
    }

    // Sort by speed (higher first), turning player breaks ties
    xEffects.sort((a, b) => {
      if (a.speed !== b.speed) return b.speed - a.speed;
      return a.player === turn ? -1 : 1;
    });

    // Execute X effects
    for (const entry of xEffects) {
      const playerName = entry.player.toUpperCase();

      await this.debugPrompt(
        `${playerName} X Effect: ${entry.effect} Begin - OK to continue`
      );

      console.log(
        `[BattleServer ${this.id}] Executing X effect: ${entry.player} speed ${entry.speed} - ${entry.effect}`
      );

      if (entry.script) {
        const opponent = entry.player === P1 ? P2 : P1;
        const context = this.createEffectContext(entry.player, opponent);
        const result = this.effectRunner.execute(entry.script, context);
        this.applyEffectContext(result, entry.player, opponent);

        // Process commands
        for (const command of result.commands) {
          const cmdResult = this.processEffectCommand(command, entry.player);
          if (cmdResult.deckNeedsShuffle) {
            if (entry.player === P1) p1DeckNeedsShuffle = true;
            else p2DeckNeedsShuffle = true;
          }
        }

        // Broadcast state after each effect so client can see changes
        this.broadcastStateValues();
      }

      await this.debugPrompt(
        `${playerName} X Effect: ${entry.effect} DONE - OK to continue`
      );
    }

    // STEP 4: Other support effects (excluding jamming and attack-changing)
    const otherSupportEffects: EffectEntry[] = [];

    // P1 support effect
    if (
      p1Values.supportCard.effect &&
      !p1Values.supportCard.effectIsJamming &&
      !p1Values.supportCard.effectChangesAttack
    ) {
      otherSupportEffects.push({
        player: P1,
        speed: p1Values.supportCard.effectSpeed,
        isXEffect: false,
        effect: p1Values.supportCard.effect,
        script: p1Values.supportCard.effectScript,
      });
    }

    // P2 support effect
    if (
      p2Values.supportCard.effect &&
      !p2Values.supportCard.effectIsJamming &&
      !p2Values.supportCard.effectChangesAttack
    ) {
      otherSupportEffects.push({
        player: P2,
        speed: p2Values.supportCard.effectSpeed,
        isXEffect: false,
        effect: p2Values.supportCard.effect,
        script: p2Values.supportCard.effectScript,
      });
    }

    // Sort by speed (higher first), turning player breaks ties
    otherSupportEffects.sort((a, b) => {
      if (a.speed !== b.speed) return b.speed - a.speed;
      return a.player === turn ? -1 : 1;
    });

    // Execute other support effects
    for (const entry of otherSupportEffects) {
      const playerName = entry.player.toUpperCase();

      await this.debugPrompt(
        `${playerName} Support Effect: ${entry.effect} Begin - OK to continue`
      );

      console.log(
        `[BattleServer ${this.id}] Executing support effect: ${entry.player} speed ${entry.speed} - ${entry.effect}`
      );

      if (entry.script) {
        const opponent = entry.player === P1 ? P2 : P1;
        const context = this.createEffectContext(entry.player, opponent);
        const result = this.effectRunner.execute(entry.script, context);
        this.applyEffectContext(result, entry.player, opponent);

        // Process commands
        for (const command of result.commands) {
          const cmdResult = this.processEffectCommand(command, entry.player);
          if (cmdResult.deckNeedsShuffle) {
            if (entry.player === P1) p1DeckNeedsShuffle = true;
            else p2DeckNeedsShuffle = true;
          }
        }

        // Broadcast state after each effect so client can see changes
        this.broadcastStateValues();
      }

      await this.debugPrompt(
        `${playerName} Support Effect: ${entry.effect} DONE - OK to continue`
      );
    }

    // Shuffle decks if needed
    if (p1DeckNeedsShuffle) {
      this.shuffleDeck(P1);
    }
    if (p2DeckNeedsShuffle) {
      this.shuffleDeck(P2);
    }

    console.log(`[BattleServer ${this.id}] Effects execution complete`);
  }

  /**
   * Process effect command from command queue
   * @param command - Command string (e.g., "draw-card|own|2")
   * @param effectPlayer - Player who activated the effect (for "own"/"opponent" resolution)
   * @returns Object with success status and whether deck needs shuffle
   */
  private processEffectCommand(
    command: string,
    effectPlayer: typeof P1 | typeof P2
  ): { success: boolean; deckNeedsShuffle: boolean } {
    const parts = command.split("|");
    const commandType = parts[0];

    console.log(`[BattleServer ${this.id}] Processing command: ${command}`);

    // Resolve "own" and "opponent" to actual players
    const resolvePlayer = (playerRef: string): typeof P1 | typeof P2 => {
      if (playerRef === "own") return effectPlayer;
      if (playerRef === "opponent") return effectPlayer === P1 ? P2 : P1;
      return playerRef as typeof P1 | typeof P2;
    };

    if (commandType === "draw-card") {
      // draw-card|player|count
      const playerRef = parts[1]!;
      const count = parseInt(parts[2]!);
      const player = resolvePlayer(playerRef);

      const deckState = this.state[player].deck;
      const handState = this.state[player].hand;

      // Find empty hand slots
      const emptySlots: number[] = [];
      for (let i = 1; i <= 7; i++) {
        if (!handState.has(i)) emptySlots.push(i);
      }

      // Validate: need at least count empty slots AND count cards in deck
      if (emptySlots.length < count || deckState.length < count) {
        console.log(
          `[BattleServer ${this.id}] draw-card failed: need ${count} empty slots and ${count} deck cards, have ${emptySlots.length} slots and ${deckState.length} cards`
        );
        return { success: false, deckNeedsShuffle: false };
      }

      // Draw cards
      for (let i = 0; i < count; i++) {
        const card = deckState.pop();
        if (card) {
          handState.set(emptySlots[i]!, card);
          const movingCardId = card.number || "";
          this.broadcastUIEffectMoveCard(
            player,
            "deck",
            `hand-${emptySlots[i]}`,
            movingCardId
          );
        }
      }

      // Update deck count
      this.state[player].deckCount = deckState.length;
      this.broadcastStateValues();

      console.log(`[BattleServer ${this.id}] ${player} drew ${count} cards`);
      return { success: true, deckNeedsShuffle: true }; // Deck was modified
    }

    if (commandType === "move-card") {
      // move-card|player|from|to|count|mode
      const playerRef = parts[1]!;
      const from = parts[2]; // hand, deck, trash, dp
      const to = parts[3]; // hand, deck, trash, dp
      const count = parseInt(parts[4]!);
      const mode = parts[5]; // random, all, top
      const player = resolvePlayer(playerRef);

      const playerCards = this.state[player];
      let deckNeedsShuffle = false;

      // Get source zone
      let sourceZone: CardData[] | Map<number, CardData>;
      if (from === "hand") sourceZone = playerCards.hand;
      else if (from === "deck") sourceZone = playerCards.deck;
      else if (from === "trash") sourceZone = playerCards.trash;
      else if (from === "dp") sourceZone = playerCards.dp;
      else {
        console.log(`[BattleServer ${this.id}] Invalid source zone: ${from}`);
        return { success: false, deckNeedsShuffle: false };
      }

      // Get target zone
      let targetZone: CardData[] | Map<number, CardData>;
      if (to === "hand") targetZone = playerCards.hand;
      else if (to === "deck") targetZone = playerCards.deck;
      else if (to === "trash") targetZone = playerCards.trash;
      else if (to === "dp") targetZone = playerCards.dp;
      else {
        console.log(`[BattleServer ${this.id}] Invalid target zone: ${to}`);
        return { success: false, deckNeedsShuffle: false };
      }

      // Validate source has enough cards
      const sourceSize =
        sourceZone instanceof Map ? sourceZone.size : sourceZone.length;
      if (sourceSize < count) {
        console.log(
          `[BattleServer ${this.id}] move-card failed: source ${from} has ${sourceSize} cards, need ${count}`
        );
        return { success: false, deckNeedsShuffle: false };
      }

      // If target is hand, validate empty slots
      if (to === "hand") {
        const handMap = targetZone as Map<number, CardData>;
        const emptySlots = Array.from({ length: 7 }, (_, i) => i + 1).filter(
          (slot) => !handMap.has(slot)
        );
        if (emptySlots.length < count) {
          console.log(
            `[BattleServer ${this.id}] move-card failed: target hand needs ${count} empty slots, has ${emptySlots.length}`
          );
          return { success: false, deckNeedsShuffle: false };
        }
      }

      // Move cards
      const movedCards: CardData[] = [];

      // Select cards from source
      if (from === "hand" && mode === "random") {
        // Random from hand
        const handMap = sourceZone as Map<number, CardData>;
        const slots = Array.from(handMap.keys());
        for (let i = 0; i < count; i++) {
          const randomIndex = Math.floor(Math.random() * slots.length);
          const slot = slots[randomIndex]!;
          const card = handMap.get(slot);
          if (card) {
            movedCards.push(card);
            handMap.delete(slot);
            slots.splice(randomIndex, 1);
          }
        }
      } else {
        // Top from array (deck, trash, dp)
        const arrayZone = sourceZone as CardData[];
        for (let i = 0; i < count; i++) {
          const card = arrayZone.pop();
          if (card) movedCards.push(card);
        }
      }

      // Add cards to target
      if (to === "hand") {
        const handMap = targetZone as Map<number, CardData>;
        const emptySlots = Array.from({ length: 7 }, (_, i) => i + 1).filter(
          (slot) => !handMap.has(slot)
        );
        movedCards.forEach((card, i) => {
          handMap.set(emptySlots[i]!, card);
          const movingCardId = card.number || "";
          this.broadcastUIEffectMoveCard(
            player,
            from,
            `hand-${emptySlots[i]}`,
            movingCardId
          );
        });
      } else {
        const arrayZone = targetZone as CardData[];
        movedCards.forEach((card) => {
          arrayZone.push(card);
          const movingCardId = card.number || "";
          this.broadcastUIEffectMoveCard(player, from, to, movingCardId);
        });
      }

      // Track if deck needs shuffle
      if (to === "deck") deckNeedsShuffle = true;

      // Update counts
      if (from === "deck" || to === "deck")
        this.state[player].deckCount = playerCards.deck.length;
      if (from === "trash" || to === "trash")
        this.state[player].trashCount = playerCards.trash.length;
      if (from === "dp" || to === "dp") {
        this.state[player].dpCount = playerCards.dp.length;
        this.state[player].dpTotal = playerCards.dp.reduce(
          (sum, card) => sum + card.dpb,
          0
        );
      }

      this.broadcastStateValues();

      console.log(
        `[BattleServer ${this.id}] Moved ${count} cards from ${from} to ${to}`
      );
      return { success: true, deckNeedsShuffle };
    }

    console.log(
      `[BattleServer ${this.id}] Unknown command type: ${commandType}`
    );
    return { success: false, deckNeedsShuffle: false };
  }

  /**
   * Shuffle a player's deck using Fisher-Yates algorithm
   * @param player - Player whose deck to shuffle
   */
  private shuffleDeck(player: typeof P1 | typeof P2) {
    const deck = this.state[player].deck;

    // Fisher-Yates shuffle
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i] as any, deck[j] as any] = [deck[j], deck[i]];
    }

    console.log(`[BattleServer ${this.id}] ${player} deck shuffled`);

    // Broadcast shuffle event to clients
    this.broadcastCommand(
      `ui|${this.generateCommandId()}|shuffle-deck|${player}`
    );
  }

  private async battleCalculation() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;

    // Take snapshot of base stats before battle effects are applied
    this.state.p1.snapshotBaseStats();
    this.state.p2.snapshotBaseStats();

    // TODO: Send UI cue that battle phase started
    // TODO: Send UI cue to reveal attack selected

    // Execute all effects in proper priority order
    await this.executeEffects();

    // Update phase
    this.state.p1.phase = "Battle!";
    this.state.p2.phase = "Battle!";
    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] Calculating battle results`);

    // Get attack selections and battle flags
    const p1Attack = this.state.p1.activeDigimon.attack!;
    const p2Attack = this.state.p2.activeDigimon.attack!;
    const p1Values = this.state.p1;
    const p2Values = this.state.p2;

    // Get attack powers (already modified by effects during executeEffects())
    let p1Power = this.getAttackPower(P1, p1Attack);
    let p2Power = this.getAttackPower(P2, p2Attack);

    console.log(
      `[BattleServer ${this.id}] Attack Power after effects - P1: ${p1Power}, P2: ${p2Power}`
    );

    // Check for a_crashing flag (replaces attack power with current HP)
    if (p1Values.activeDigimon.crashing) {
      p1Power = p1Values.activeDigimon.hp;
      console.log(
        `[BattleServer ${this.id}] P1 is crashing! Power = ${p1Power} (current HP)`
      );
    }
    if (p2Values.activeDigimon.crashing) {
      p2Power = p2Values.activeDigimon.hp;
      console.log(
        `[BattleServer ${this.id}] P2 is crashing! Power = ${p2Power} (current HP)`
      );
    }

    // Check for a_countering flags - complex logic
    const p1Countering = p1Values.activeDigimon.countering.length > 0;
    const p2Countering = p2Values.activeDigimon.countering.length > 0;
    const p1CountersP2 =
      p1Countering && p1Values.activeDigimon.countering.includes(p2Attack);
    const p2CountersP1 =
      p2Countering && p2Values.activeDigimon.countering.includes(p1Attack);

    // If both are countering, both attacks are voided
    if (p1Countering && p2Countering) {
      console.log(
        `[BattleServer ${this.id}] Both players countering - both attacks voided!`
      );

      // Clean up and continue to next turn
      this.discardSupportCards();
      await this.battleTurnEnd();
      return;
    }

    // Determine attack order based on flags
    let firstAttacker: typeof P1 | typeof P2;
    let secondAttacker: typeof P1 | typeof P2;

    // Counter attack takes priority
    if (p1CountersP2) {
      firstAttacker = P2; // P2 attacks first but takes 0 damage
      secondAttacker = P1; // P1 counters with P2's power
      p1Power = p2Power; // P1 uses P2's power
      console.log(
        `[BattleServer ${this.id}] P1 countering P2's attack! P1 will attack with ${p1Power}`
      );
    } else if (p2CountersP1) {
      firstAttacker = P1; // P1 attacks first but takes 0 damage
      secondAttacker = P2; // P2 counters with P1's power
      p2Power = p1Power; // P2 uses P1's power
      console.log(
        `[BattleServer ${this.id}] P2 countering P1's attack! P2 will attack with ${p2Power}`
      );
    }
    // If countering but opponent's attack is not in list, attack fails
    else if (p1Countering && !p1CountersP2) {
      p1Power = 0;
      console.log(
        `[BattleServer ${this.id}] P1 countering failed - opponent not using expected attack`
      );
      firstAttacker = turn;
      secondAttacker = idle;
    } else if (p2Countering && !p2CountersP1) {
      p2Power = 0;
      console.log(
        `[BattleServer ${this.id}] P2 countering failed - opponent not using expected attack`
      );
      firstAttacker = turn;
      secondAttacker = idle;
    }
    // Check a_first_attack flag
    else if (
      p1Values.activeDigimon.firstAttack &&
      !p2Values.activeDigimon.firstAttack
    ) {
      firstAttacker = P1;
      secondAttacker = P2;
      console.log(
        `[BattleServer ${this.id}] P1 attacks first (first attack flag)`
      );
    } else if (
      p2Values.activeDigimon.firstAttack &&
      !p1Values.activeDigimon.firstAttack
    ) {
      firstAttacker = P2;
      secondAttacker = P1;
      console.log(
        `[BattleServer ${this.id}] P2 attacks first (first attack flag)`
      );
    }
    // Both have first_attack or neither - use turn order
    else {
      firstAttacker = turn;
      secondAttacker = idle;
      console.log(
        `[BattleServer ${this.id}] Normal turn order - ${firstAttacker} attacks first`
      );
    }

    const firstPower = firstAttacker === P1 ? p1Power : p2Power;
    const secondPower = firstAttacker === P1 ? p2Power : p1Power;
    const firstValues = this.state[firstAttacker];
    const secondValues = this.state[secondAttacker];

    // First attacker attacks
    const firstAttackerName = firstAttacker.toUpperCase();
    const firstAttackName =
      firstAttacker === P1
        ? this.state.p1.activeDigimon.cAttack ||
          this.state.p1.activeDigimon.tAttack ||
          this.state.p1.activeDigimon.xAttack
        : this.state.p2.activeDigimon.cAttack ||
          this.state.p2.activeDigimon.tAttack ||
          this.state.p2.activeDigimon.xAttack;

    await this.debugPrompt(
      `${firstAttackerName} Attack (${firstAttackName}) Begin - OK to continue`
    );

    let damageDealt = firstPower;
    const isCountered =
      (firstAttacker === P1 && p2CountersP1) ||
      (firstAttacker === P2 && p1CountersP2);

    if (isCountered) {
      // Countered attack deals 0 damage
      damageDealt = 0;
      console.log(
        `[BattleServer ${this.id}] ${firstAttacker}'s attack was countered - 0 damage`
      );

      // TODO: Send UI cue firstAttacker attack fails
      // TODO: Send UI cue secondAttacker attack success
      // TODO: Send UI cue firstAttacker get attacked
    } else {
      const newHp = Math.max(0, secondValues.activeDigimon.hp - damageDealt);
      secondValues.updateActiveStats({ hp: newHp });
      console.log(
        `[BattleServer ${this.id}] ${secondAttacker} takes ${damageDealt} damage, HP: ${secondValues.activeDigimon.hp}`
      );

      // TODO: Send UI cue firstAttacker attack success or attack with crash if crashing
      // TODO: Send UI cue secondAttacker get attacked or skip if firstAttacker attack with crash

      // Handle a_absorbing (heal for damage dealt, capped to opponent's remaining HP before damage)
      if (firstValues.activeDigimon.absorbing) {
        const healAmount = Math.min(
          damageDealt,
          secondValues.activeDigimon.hp + damageDealt
        );
        firstValues.updateActiveStats({
          hp: firstValues.activeDigimon.hp + healAmount,
        });
        console.log(
          `[BattleServer ${this.id}] ${firstAttacker} absorbs ${healAmount} HP (total: ${firstValues.activeDigimon.hp})`
        );

        // TODO: Send UI cue firstAttacker absorb hp
      }
    }

    // Handle a_crashing (after dealing damage, set HP to 10)
    if (firstValues.activeDigimon.crashing && !isCountered) {
      firstValues.updateActiveStats({ hp: 10 });
      console.log(
        `[BattleServer ${this.id}] ${firstAttacker} crashed! HP set to 10`
      );
    }

    await this.debugPrompt(
      `${firstAttackerName} Attack (${firstAttackName}) END - OK to continue`
    );

    const secondKO = secondValues.activeDigimon.hp === 0;

    // If second defender survives, they counter-attack
    if (!secondKO) {
      this.broadcastStateValues();

      // Second attacker attacks
      const secondAttackerName = secondAttacker.toUpperCase();
      const secondAttackName =
        secondAttacker === P1
          ? this.state.p1.activeDigimon.cAttack ||
            this.state.p1.activeDigimon.tAttack ||
            this.state.p1.activeDigimon.xAttack
          : this.state.p2.activeDigimon.cAttack ||
            this.state.p2.activeDigimon.tAttack ||
            this.state.p2.activeDigimon.xAttack;

      await this.debugPrompt(
        `${secondAttackerName} Attack (${secondAttackName}) Begin - OK to continue`
      );

      damageDealt = secondPower;
      const isCountered2 =
        (secondAttacker === P1 && p2CountersP1) ||
        (secondAttacker === P2 && p1CountersP2);

      if (isCountered2) {
        // Countered attack deals 0 damage
        damageDealt = 0;

        // TODO: Send UI cue secondAttacker attack fails
        // TODO: Send UI cue firstAttacker attack success
        // TODO: Send UI cue secondAttacker get attacked
        console.log(
          `[BattleServer ${this.id}] ${secondAttacker}'s attack was countered - 0 damage`
        );
      } else {
        const newHp = Math.max(0, firstValues.activeDigimon.hp - damageDealt);
        firstValues.updateActiveStats({ hp: newHp });

        // TODO: Send UI cue secondAttacker attack success or attack with crash if crashing
        // TODO: Send UI cue firstAttacker get attacked or skip if secondAttacker attack with crash
        console.log(
          `[BattleServer ${this.id}] ${firstAttacker} takes ${damageDealt} damage (counter), HP: ${firstValues.activeDigimon.hp}`
        );

        // Handle a_absorbing
        if (secondValues.activeDigimon.absorbing) {
          const healAmount = Math.min(
            damageDealt,
            firstValues.activeDigimon.hp + damageDealt
          );
          secondValues.updateActiveStats({
            hp: secondValues.activeDigimon.hp + healAmount,
          });

          // TODO: Send UI cue secondAttacker absorb hp
          console.log(
            `[BattleServer ${this.id}] ${secondAttacker} absorbs ${healAmount} HP (total: ${secondValues.activeDigimon.hp})`
          );
        }
      }

      // Handle a_crashing
      if (secondValues.activeDigimon.crashing && !isCountered2) {
        secondValues.updateActiveStats({ hp: 10 });
        console.log(
          `[BattleServer ${this.id}] ${secondAttacker} crashed! HP set to 10`
        );
      }

      await this.debugPrompt(
        `${secondAttackerName} Attack (${secondAttackName}) END - OK to continue`
      );

      const firstKO = firstValues.activeDigimon.hp === 0;

      // Handle first attacker KO
      if (firstKO) {
        this.handleKO(firstAttacker, secondAttacker);
        return;
      }
    } else {
      // Handle second defender KO
      this.handleKO(secondAttacker, firstAttacker);
      return;
    }

    // Clean up support cards (move to trash)
    this.discardSupportCards();

    // Continue to next turn (will broadcast state after resetting stats)
    // TODO: Send UI cue that battle phase end
    await this.battleTurnEnd();
  }

  /**
   * Get attack power for a player based on selected attack
   */
  private getAttackPower(
    player: typeof P1 | typeof P2,
    attack: "c" | "t" | "x"
  ): number {
    const values = this.state[player];
    switch (attack) {
      case "c":
        return values.activeDigimon.cPower;
      case "t":
        return values.activeDigimon.tPower;
      case "x":
        return values.activeDigimon.xPower;
    }
  }

  /**
   * Handle KO - remove active digimon, increase win count
   * @param loser - Player who was KO'd
   * @param winner - Player who scored the KO
   */
  private async handleKO(
    loser: typeof P1 | typeof P2,
    winner: typeof P1 | typeof P2
  ) {
    console.log(`[BattleServer ${this.id}] ${loser} was KO'd by ${winner}!`);

    const loserActiveState = this.state[loser].active;
    const loserTrashState = this.state[loser].trash;
    const loserArmorState = this.state[loser].armors;
    const winnerValues = this.state[winner];
    const loserValues = this.state[loser];

    // Check for revival flag - if active, revive instead of trashing
    if (loserValues.activeDigimon.reviving > 0) {
      console.log(
        `[BattleServer ${this.id}] ${loser} revives with ${loserValues.activeDigimon.reviving} HP!`
      );

      // Give winner their win mark
      winnerValues.winCount++;

      // Set HP to revival value instead of 0
      loserValues.updateActiveStats({ hp: loserValues.activeDigimon.reviving });

      // Update base snapshot to match new HP (revival creates a new base state)
      loserValues.activeDigimon = loserValues.activeDigimon
        .withStats({
          hp: loserValues.activeDigimon.reviving,
        })
        .withBaseStatsSnapshot();

      // Send updated values
      this.broadcastStateValues();

      // Send win light UI command
      this.sendServerCommand(
        winner,
        `ui|${this.generateCommandId()}|win-light|${winner}|${
          winnerValues.winCount
        }`
      );

      // Check for game over (3 wins)
      if (winnerValues.winCount >= 3) {
        this.declareWinner(winner, loser, "3 Wins!");
        return;
      }

      // Clean up support cards
      this.discardSupportCards();

      // Continue to next turn
      await this.battleTurnEnd();
      return;
    }

    // Normal KO logic - trash active cards
    // Check if top card is an armor card
    const topCard = loserActiveState[loserActiveState.length - 1];
    const isArmorActive = topCard && isArmorCard(topCard.number);

    if (isArmorActive && loserActiveState.length >= 2) {
      // Armor digivolution - handle specially
      console.log(
        `[BattleServer ${this.id}] Armor defeated, returning armor to slot`
      );

      // Pop armor card and return to armor slot
      const armorCard = loserActiveState.pop();
      if (armorCard) {
        // Find first empty armor slot (armor slots are keyed by card ID string)
        loserArmorState.set(armorCard.number, armorCard);
      }

      // Pop partner and send to trash
      const partnerCard = loserActiveState.pop();
      if (partnerCard) {
        loserTrashState.push(partnerCard);
      }

      // Move any remaining cards in stack to trash (shouldn't happen normally)
      while (loserActiveState.length > 0) {
        const card = loserActiveState.pop();
        if (card) {
          loserTrashState.push(card);
        }
      }
    } else {
      // Normal defeat - move all active cards to trash (entire stack)
      while (loserActiveState.length > 0) {
        const card = loserActiveState.pop();
        if (card) {
          loserTrashState.push(card);
        }
      }
    }

    // Update win count
    winnerValues.winCount++;

    // Capture cardId before resetting
    const loserActiveCardId = loserValues.activeDigimon.cardId || "";

    // Reset loser's active values
    loserValues.activeDigimon = ActiveDigimonValue.empty();
    loserValues.trashCount = loserTrashState.length;

    // Visual move to trash for BOTH players (for animation)
    this.broadcastUIEffectMoveCard(loser, "active", "trash", loserActiveCardId);

    // Send updated values
    this.broadcastStateValues();

    // Send win light UI command
    this.sendServerCommand(
      winner,
      `ui|${this.generateCommandId()}|win-light|${winner}|${
        winnerValues.winCount
      }`
    );

    // Check for game over (3 wins)
    if (winnerValues.winCount >= 3) {
      this.declareWinner(winner, loser, "3 Wins!");
      return;
    }

    // Clean up support cards
    this.discardSupportCards();

    // Continue to next turn
    this.battleTurnEnd();
  }

  /**
   * Discard support cards to trash
   */
  private discardSupportCards() {
    // P1 support
    if (this.state.p1.support) {
      const supportCard = this.state.p1.support;
      const movingCardId = supportCard.number || "";
      this.state.p1.trash.push(supportCard);
      this.state.p1.support = null;

      this.state.p1.supportCard = SupportCardValue.empty();
      this.state.p1.trashCount = this.state.p1.trash.length;

      // Visual move to trash for BOTH players (for animation)
      this.broadcastUIEffectMoveCard(P1, "support", "trash", movingCardId);
    }

    // P2 support
    if (this.state.p2.support) {
      const supportCard = this.state.p2.support;
      const movingCardId = supportCard.number || "";
      this.state.p2.trash.push(supportCard);
      this.state.p2.support = null;

      this.state.p2.supportCard = SupportCardValue.empty();
      this.state.p2.trashCount = this.state.p2.trash.length;

      // Visual move to trash for BOTH players (for animation)
      this.broadcastUIEffectMoveCard(P2, "support", "trash", movingCardId);
    }

    // Send updated values
    this.broadcastStateValues();
  }

  private async battleTurnEnd() {
    console.log(`[BattleServer ${this.id}] Turn ending, switching players`);

    // Reset stats to base values (removes temporary battle effects, preserves penalties)
    this.state.p1.resetToBaseStats();
    this.state.p2.resetToBaseStats();

    // Reset battle flags for both players
    this.state.p1.resetBattleFlags();
    this.state.p2.resetBattleFlags();

    console.log(
      `[BattleServer ${this.id}] Battle flags, attack selections, and support voided reset`
    );

    // Switch turn
    this.switchTurn(this.currentTurn!);

    // Send updated values
    this.broadcastStateValues();

    // Start next round - drawing phase
    await this.battleDrawingPhase();
  }

  private async broadcastStateValues() {
    // Sync hand cards from state to values for both players
    // Convert Map to Record object to preserve slot indices
    // Sync hand cards using helper methods (replaces 40 lines of duplicate code)
    // Sync display data from card collections
    this.state.p1.syncHandCards();
    this.state.p1.syncCardIds();

    this.state.p2.syncHandCards();
    this.state.p2.syncCardIds();

    // Create packed format for MessagePack (30-50% bandwidth reduction)
    const packedState = {
      p1: this.state.p1.toPackedFormat(),
      p2: this.state.p2.toPackedFormat(),
    };

    // Encode with MessagePack
    const encoded = encode(packedState);

    // Convert to base64 for transport over text-based WebSocket
    const base64Data = Buffer.from(encoded).toString("base64");

    // Send MessagePack-encoded state to both players
    this.sendServerCommand(
      P1,
      `ui|${this.generateCommandId()}|set-value-msgpack|${P1}|${base64Data}`
    );

    this.sendServerCommand(
      P2,
      `ui|${this.generateCommandId()}|set-value-msgpack|${P2}|${base64Data}`
    );
  }

  /**
   * Begin the battle
   */
  async begin() {
    // Main Logic
    console.log(`[BattleServer ${this.id}] Battle starting!`);

    // Add initial snapshot to history
    this.history.push({
      type: "snapshot",
      state: this.state,
      timestamp: Date.now(),
    });

    // Initialize deck state with shuffled cards
    this.state.p1.deck = this.shuffle(this.players.p1.deck_cards);
    this.state.p2.deck = this.shuffle(this.players.p2.deck_cards);

    // Sync deck values
    this.state.p1.deckCount = this.state.p1.deck.length;
    this.state.p2.deckCount = this.state.p2.deck.length;

    // Emit battle begin event
    this.emit("battleBegin", {
      battleId: this.id,
    });

    // Trigger battle start countdown (3-2-1)
    this.broadcastCommand(`cue|${this.generateCommandId()}|battle-start`);

    // Step 1. Choose randomly who will start 1st attack
    this.switchTurn(); // Randomly select first player

    // Set values
    this.broadcastStateValues();

    // Notify both clients
    this.broadcastDialog(
      this.currentTurn!,
      "System",
      "You have the first turn!"
    );
    this.broadcastDialog(
      this.idleTurn!,
      "System",
      `${this.players[this.currentTurn!].name} has the first turn.`
    );

    await this.battleDrawingPhase();
  }

  /**
   * Disband the battle (request cleanup)
   * @param reason - Reason for disbanding
   */
  disband(reason: string = "Battle ended") {
    console.log(`[BattleServer ${this.id}] Disbanding: ${reason}`);
    this.emit("disband", {
      battleId: this.id,
      reason,
    });
  }
}

export { BattleServer, type PlayerData };
