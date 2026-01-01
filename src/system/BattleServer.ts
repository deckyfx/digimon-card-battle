import { EventEmitter } from "events";
import type { masterCards, playerPartners } from "../db/schema";
import type { Specialty } from "./types";
import {
  isDigivolveOptionCard,
  isPartnerCard,
  getPartnerArmors,
  isArmorCard,
} from "./PartnerConfig";
import { EffectRunner } from "./EffectRunner";
import type { PlayerContext, EffectContext } from "./EffectContext";
import { PlayerBattleStateServer } from "./battle-state";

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

interface StateCardPlayer {
  deck: CardData[];
  hand: Map<number, CardData>;
  active: CardData[];
  support: CardData | null;
  armors: Map<number, CardData>;
  dp: CardData[];
  trash: CardData[];
}

interface StateValuePlayer {
  name: string;
  deck_name: string;
  phase: null | string;
  win_count: number;
  a_name: string;
  a_level: string;
  a_hp: number;
  a_c_power: number;
  a_c_attack: null | string;
  a_t_power: number;
  a_t_attack: null | string;
  a_x_power: number;
  a_x_attack: null | string;
  a_x_effect: null | string;
  a_x_effect_script: string;
  a_x_effect_speed: number;
  a_x_effect_is_jamming: boolean;
  a_x_effect_changes_attack: boolean;
  a_attack: null | "c" | "t" | "x";
  a_speciality: null | Specialty;
  a_penalty: null | "half" | "quatre";
  // Base attack power snapshot (with penalties, before battle effects)
  a_base_c_power: number;
  a_base_t_power: number;
  a_base_x_power: number;
  a_base_hp: number;
  a_base_speciality: null | Specialty;
  support_effect: null | string;
  support_effect_script: string;
  support_effect_speed: number;
  support_effect_is_jamming: boolean;
  support_effect_changes_attack: boolean;
  support_card_name: null | string;
  a_countering: ("c" | "t" | "x")[];
  a_reviving: number; // 0 = no revival, >0 = HP to revive to
  a_first_attack: boolean;
  a_crashing: boolean;
  a_absorbing: boolean;
  a_jamming: boolean; // Voids opponent's support effect
  support_voided: boolean; // Support effect was voided by opponent jamming
  dp_total: number;
  dp_count: number;
  trash_count: number;
  deck_count: number;
  is_turn: boolean;
  is_idle: boolean;
  // Hand card display data (sent to client for rendering)
  // Map of slot number to card data
  hand_cards: Record<
    number,
    {
      id: string; // Card no (string)
      name: string;
      level: string;
      type: string;
      specialty?: string;
      hp?: number;
      cPow?: number;
      tPow?: number;
      xPow?: number;
      xEffect?: string;
      support?: string;
      dpb?: number;
      dpr?: number;
    }
  >;
  // Card nos for other card locations (for image rendering, string type)
  a_card_id: string | null; // Active digimon card no
  support_card_id: string | null; // Support card no
  dp_top_card_id: string | null; // Top card of DP pile no
  trash_top_card_id: string | null; // Top card of trash pile no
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
  debugMode: boolean; // Toggle for step-by-step battle debugging
  state: {
    cards: {
      p1: StateCardPlayer;
      p2: StateCardPlayer;
    };
    values: {
      p1: StateValuePlayer;
      p2: StateValuePlayer;
    };
  };
  // Helper instances for DRY elimination
  private stateHelpers: {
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
    this.debugMode = true; // Set to true to enable step-by-step debugging
    this.state = {
      cards: {
        p1: {
          deck: [],
          hand: new Map(),
          active: [],
          support: null,
          armors: new Map(),
          dp: [],
          trash: [],
        },
        p2: {
          deck: [],
          hand: new Map(),
          active: [],
          support: null,
          armors: new Map(),
          dp: [],
          trash: [],
        },
      },
      values: {
        p1: {
          name: p1Data.name,
          deck_name: p1Data.deck_name,
          phase: null,
          win_count: 0,
          a_name: "",
          a_level: "",
          a_hp: 0,
          a_c_power: 0,
          a_c_attack: null,
          a_t_power: 0,
          a_t_attack: null,
          a_x_power: 0,
          a_x_attack: null,
          a_x_effect: null,
          a_x_effect_script: "",
          a_x_effect_speed: 0,
          a_x_effect_is_jamming: false,
          a_x_effect_changes_attack: false,
          a_attack: null,
          a_speciality: null,
          a_penalty: null,
          a_base_c_power: 0,
          a_base_t_power: 0,
          a_base_x_power: 0,
          a_base_hp: 0,
          a_base_speciality: null,
          support_effect: null,
          support_effect_script: "",
          support_effect_speed: 0,
          support_effect_is_jamming: false,
          support_effect_changes_attack: false,
          support_card_name: null,
          a_countering: [],
          a_reviving: 0,
          a_first_attack: false,
          a_crashing: false,
          a_absorbing: false,
          a_jamming: false,
          support_voided: false,
          dp_total: 0,
          dp_count: 0,
          trash_count: 0,
          deck_count: 30,
          is_turn: false,
          is_idle: false,
          hand_cards: {},
          a_card_id: null,
          support_card_id: null,
          dp_top_card_id: null,
          trash_top_card_id: null,
        },
        p2: {
          name: p2Data.name,
          deck_name: p2Data.deck_name,
          phase: null,
          win_count: 0,
          a_name: "",
          a_level: "",
          a_hp: 0,
          a_c_power: 0,
          a_c_attack: null,
          a_t_power: 0,
          a_t_attack: null,
          a_x_power: 0,
          a_x_attack: null,
          a_x_effect: null,
          a_x_effect_script: "",
          a_x_effect_speed: 0,
          a_x_effect_is_jamming: false,
          a_x_effect_changes_attack: false,
          a_attack: null,
          a_speciality: null,
          a_penalty: null,
          a_base_c_power: 0,
          a_base_t_power: 0,
          a_base_x_power: 0,
          a_base_hp: 0,
          a_base_speciality: null,
          support_effect: null,
          support_effect_script: "",
          support_effect_speed: 0,
          support_effect_is_jamming: false,
          support_effect_changes_attack: false,
          support_card_name: null,
          a_countering: [],
          a_reviving: 0,
          a_first_attack: false,
          a_crashing: false,
          a_absorbing: false,
          a_jamming: false,
          support_voided: false,
          dp_total: 0,
          dp_count: 0,
          trash_count: 0,
          deck_count: 30,
          is_turn: false,
          is_idle: false,
          hand_cards: {},
          a_card_id: null,
          support_card_id: null,
          dp_top_card_id: null,
          trash_top_card_id: null,
        },
      },
    };

    // Initialize helper instances for DRY elimination
    this.stateHelpers = {
      p1: new PlayerBattleStateServer(
        p1Data.name,
        p1Data.deck_name,
        this.state.cards.p1.hand,
        this.state.cards.p1.active,
        this.state.cards.p1.support,
        this.state.cards.p1.dp,
        this.state.cards.p1.trash
      ),
      p2: new PlayerBattleStateServer(
        p2Data.name,
        p2Data.deck_name,
        this.state.cards.p2.hand,
        this.state.cards.p2.active,
        this.state.cards.p2.support,
        this.state.cards.p2.dp,
        this.state.cards.p2.trash
      ),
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
    if (!this.debugMode) return;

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
   * Round down to nearest 10-base point with minimum of 10
   * All numbers in this game follow 10-base point system (10, 20, 30, etc.)
   * @param value - Value to round
   * @returns Rounded value (minimum 10)
   */
  private roundToBase10(value: number): number {
    const rounded = Math.floor(value / 10) * 10;
    return Math.max(10, rounded);
  }

  /**
   * Apply penalty modifier to a stat value based on level
   * Follows 10-base point system: all results rounded down to nearest 10, minimum 10
   * Examples:
   * - C level (half): 50→20, 40→20, 30→10, 20→10
   * - U level (quarter): 100→20, 80→20, 60→10, 50→10, 40→10
   * @param value - Original stat value
   * @param level - Card level
   * @returns Modified stat value
   */
  private applyPenaltyModifier(value: number, level: string): number {
    if (level === "C") {
      // Champion level: half power
      return this.roundToBase10(value / 2);
    } else if (level === "U") {
      // Ultimate level: quarter power
      return this.roundToBase10(value / 4);
    }
    // R (Rookie) or A (Armor): no penalty
    return value;
  }

  /**
   * Get penalty type based on card level
   * @param level - Card level
   * @returns Penalty type or null
   */
  private getPenaltyType(level: string): "half" | "quatre" | null {
    if (level === "C") return "half";
    if (level === "U") return "quatre";
    return null;
  }

  /**
   * Take a snapshot of base stats (with penalties) before battle effects are applied
   * This preserves the "clean" stats that should be restored after battle
   */
  private snapshotBaseStats() {
    // Snapshot P1
    this.state.values.p1.a_base_c_power = this.state.values.p1.a_c_power;
    this.state.values.p1.a_base_t_power = this.state.values.p1.a_t_power;
    this.state.values.p1.a_base_x_power = this.state.values.p1.a_x_power;
    this.state.values.p1.a_base_hp = this.state.values.p1.a_hp;
    this.state.values.p1.a_base_speciality = this.state.values.p1.a_speciality;

    // Snapshot P2
    this.state.values.p2.a_base_c_power = this.state.values.p2.a_c_power;
    this.state.values.p2.a_base_t_power = this.state.values.p2.a_t_power;
    this.state.values.p2.a_base_x_power = this.state.values.p2.a_x_power;
    this.state.values.p2.a_base_hp = this.state.values.p2.a_hp;
    this.state.values.p2.a_base_speciality = this.state.values.p2.a_speciality;

    console.log(`[BattleServer ${this.id}] Snapshot taken - P1: ${this.state.values.p1.a_base_c_power}/${this.state.values.p1.a_base_t_power}/${this.state.values.p1.a_base_x_power}, P2: ${this.state.values.p2.a_base_c_power}/${this.state.values.p2.a_base_t_power}/${this.state.values.p2.a_base_x_power}`);
  }

  /**
   * Reset stats to base snapshot after battle effects have resolved
   * This removes temporary battle effects while preserving penalties
   */
  private resetToBaseStats() {
    // Only reset attack powers and specialty, NOT HP (HP damage persists across turns)
    if (this.state.cards.p1.active.length > 0) {
      this.state.values.p1.a_c_power = this.state.values.p1.a_base_c_power;
      this.state.values.p1.a_t_power = this.state.values.p1.a_base_t_power;
      this.state.values.p1.a_x_power = this.state.values.p1.a_base_x_power;
      // HP is NOT reset - damage persists
      this.state.values.p1.a_speciality = this.state.values.p1.a_base_speciality;
    }

    if (this.state.cards.p2.active.length > 0) {
      this.state.values.p2.a_c_power = this.state.values.p2.a_base_c_power;
      this.state.values.p2.a_t_power = this.state.values.p2.a_base_t_power;
      this.state.values.p2.a_x_power = this.state.values.p2.a_base_x_power;
      // HP is NOT reset - damage persists
      this.state.values.p2.a_speciality = this.state.values.p2.a_base_speciality;
    }

    console.log(`[BattleServer ${this.id}] Attack powers reset to base - P1: ${this.state.values.p1.a_c_power}/${this.state.values.p1.a_t_power}/${this.state.values.p1.a_x_power}, P2: ${this.state.values.p2.a_c_power}/${this.state.values.p2.a_t_power}/${this.state.values.p2.a_x_power}`);
  }

  /**
   * Draw a card from deck to hand slot
   * @param player - Target player
   * @param slot - Hand slot number (1-4)
   */
  private drawCardToHand(player: typeof P1 | typeof P2, slot: number) {
    const handState = this.state.cards[player].hand;
    const deckState = this.state.cards[player].deck;
    const playerValues = this.state.values[player];

    // Pop card from deck
    const card = deckState.shift();

    if (card) {
      // Send visual move command FIRST (before state update)
      this.broadcastCommand(
        `ui|${this.generateCommandId()}|move-card|${player}|deck|hand-${slot}`
      );

      // Add to hand state
      handState.set(slot, card);

      // Update UI values for both players (includes hand_cards sync)
      playerValues.deck_count = deckState.length;
      this.broadcastStateValues();
    }
  }

  /**
   * Discard a card from hand to trash
   * @param player - Target player
   * @param slot - Hand slot number (1-4)
   */
  private discardCardFromHand(player: typeof P1 | typeof P2, slot: number) {
    const handState = this.state.cards[player].hand;
    const trashState = this.state.cards[player].trash;
    const playerValues = this.state.values[player];

    // Get card from hand
    const card = handState.get(slot);

    if (card) {
      // Send visual move FIRST (before removing from hand)
      this.broadcastCommand(
        `ui|${this.generateCommandId()}|move-card|${player}|hand-${slot}|trash`
      );

      // Add to trash pile
      trashState.push(card);

      // Remove from hand state
      handState.delete(slot);

      // Update UI values for both players (includes hand_cards sync)
      playerValues.trash_count = trashState.length;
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
    this.sendServerCommand(
      winner,
      `ui|${this.generateCommandId()}|dialog|${winner}|System|Victory! ${reason}`
    );

    // Send defeat message to loser
    this.sendServerCommand(
      loser,
      `ui|${this.generateCommandId()}|dialog|${loser}|System|Defeat! ${reason}`
    );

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
      this.currentTurn = Math.random() < 0.5 ? P1 : P2;
    } else {
      // Switch turns
      this.currentTurn = current === P1 ? P2 : P1;
    }
    this.idleTurn = this.currentTurn === P1 ? P2 : P1;

    // Also set values state
    this.state.values.p1.is_turn = this.currentTurn === P1;
    this.state.values.p1.is_idle = this.currentTurn !== P1;
    this.state.values.p2.is_turn = this.currentTurn === P2;
    this.state.values.p2.is_idle = this.currentTurn !== P2;
  }

  private async battleDrawingPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const P_TURN_DATA = this.players[turn];
    const playerValues = this.state.values[turn];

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
    const handState = this.state.cards[turn].hand;
    const deckState = this.state.cards[turn].deck;
    const activeState = this.state.cards[turn].active;

    for (let slot = 1; slot <= 4; slot++) {
      // Stop if deck is empty
      if (deckState.length === 0) {
        this.sendServerCommand(
          turn,
          `ui|${this.generateCommandId()}|dialog|${turn}|System|Deck is empty! Cannot draw more cards.`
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
      this.sendServerCommand(
        turn,
        `ui|${this.generateCommandId()}|dialog|${turn}|System|No Digimon in hand! You must redraw.`
      );

      // Discard all hand cards to trash
      for (const slot of Array.from(handState.keys())) {
        this.discardCardFromHand(turn, slot);
      }

      // Draw again (recursive call)
      await this.battleDrawingPhase();
      return;
    }

    // TODO: Re-enable mulligan prompt after UI debugging
    // Send prompt to ask if player wants to redraw
    // const answerIndex = await this.sendPrompt(
    //   turn,
    //   "Are you content with your hand?",
    //   ["Redraw", "Keep"]
    // );

    // if (answerIndex === "1") {
    //   // Redraw - discard hand to trash and draw new cards
    //   console.log(`[BattleServer ${this.id}] ${turn} chose to redraw`);

    //   // Discard all hand cards to trash
    //   for (const slot of Array.from(handState.keys())) {
    //     this.discardCardFromHand(turn, slot);
    //   }

    //   // Draw again (recursive call)
    //   await this.battleDrawingPhase();
    // } else {
    //   // Keep - proceed to next phase
    //   console.log(`[BattleServer ${this.id}] ${turn} chose to keep hand`);
    //   await this.battleSelectDigimonPhase();
    // }

    // For now, just halt here for UI debugging
    // But first, send state update so UI can show the drawn cards
    this.broadcastStateValues();
    console.log(`[BattleServer ${this.id}] Battle halted after drawing for UI debugging`);
    // await this.battleSelectDigimonPhase();
  }

  private async battleSelectDigimonPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const activeState = this.state.cards[turn].active;
    const handState = this.state.cards[turn].hand;
    const playerValues = this.state.values[turn];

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

    // Send pick request to select digimon
    this.sendServerCommand(
      turn,
      `ui|${this.generateCommandId()}|dialog|${turn}|System|Select your Active Digimon`
    );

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
    const armorState = this.state.cards[turn].armors;
    const isPartner = isPartnerCard(selectedCard.number);

    // Find the armor assigned to this partner (each partner has at most 1 armor)
    let partnerArmorCard: CardData | null = null;
    let partnerArmorSlot: number | null = null;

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
        this.broadcastCommand(
          `ui|${this.generateCommandId()}|move-card|${turn}|hand-${selectedSlot}|active`
        );

        // Move partner from hand to active
        activeState.push(selectedCard);
        handState.delete(selectedSlot);

        // Stack armor on top
        activeState.push(partnerArmorCard);

        // Apply stats from armor (Armor level has no penalty)
        playerValues.a_name = partnerArmorCard.name;
        playerValues.a_level = partnerArmorCard.level;
        playerValues.a_penalty = null; // Armor level has no penalty
        playerValues.a_hp = partnerArmorCard.hp;
        playerValues.a_c_power = partnerArmorCard.cPow;
        playerValues.a_c_attack = partnerArmorCard.cAttack;
        playerValues.a_t_power = partnerArmorCard.tPow;
        playerValues.a_t_attack = partnerArmorCard.tAttack;
        playerValues.a_x_power = partnerArmorCard.xPow;
        playerValues.a_x_attack = partnerArmorCard.xAttack;
        playerValues.a_x_effect = partnerArmorCard.xEffect;
        playerValues.a_x_effect_script = partnerArmorCard.xEffectScript;
        playerValues.a_x_effect_speed = partnerArmorCard.xEffectSpeed;
        playerValues.a_x_effect_is_jamming = partnerArmorCard.xEffectIsJamming;
        playerValues.a_x_effect_changes_attack = partnerArmorCard.xEffectChangesAttack;
        playerValues.a_speciality = partnerArmorCard.specialty as Specialty;

        // Set base snapshot to current values (armor has no penalties)
        playerValues.a_base_c_power = playerValues.a_c_power;
        playerValues.a_base_t_power = playerValues.a_t_power;
        playerValues.a_base_x_power = playerValues.a_x_power;
        playerValues.a_base_hp = playerValues.a_hp;
        playerValues.a_base_speciality = playerValues.a_speciality;

        this.broadcastStateValues();

        this.sendServerCommand(
          turn,
          `ui|${this.generateCommandId()}|dialog|${turn}|System|Armor Digivolved to ${
            partnerArmorCard.name
          }!`
        );

        armorDigivolved = true;

        // Skip confirmation, go directly to DP phase
        await this.battleDigivolvePhase();
        return;
      }
    }

    // If no armor digivolution, continue with normal flow
    if (!armorDigivolved) {
      // Send visual move command FIRST (before state update) so client can animate while card still visible
      this.broadcastCommand(
        `ui|${this.generateCommandId()}|move-card|${turn}|hand-${selectedSlot}|active`
      );

      // Move card from hand to active slot
      activeState.push(selectedCard);
      handState.delete(selectedSlot);

      // Apply penalty modifiers based on level (C = half, U = quarter)
      const cardLevel = selectedCard.level;
      playerValues.a_name = selectedCard.name;
      playerValues.a_level = selectedCard.level;
      playerValues.a_penalty = this.getPenaltyType(cardLevel);
      playerValues.a_hp = this.applyPenaltyModifier(selectedCard.hp, cardLevel);
      playerValues.a_c_power = this.applyPenaltyModifier(
        selectedCard.cPow,
        cardLevel
      );
      playerValues.a_c_attack = selectedCard.cAttack;
      playerValues.a_t_power = this.applyPenaltyModifier(
        selectedCard.tPow,
        cardLevel
      );
      playerValues.a_t_attack = selectedCard.tAttack;
      playerValues.a_x_power = this.applyPenaltyModifier(
        selectedCard.xPow,
        cardLevel
      );
      playerValues.a_x_attack = selectedCard.xAttack;
      playerValues.a_x_effect = selectedCard.xEffect;
      playerValues.a_x_effect_script = selectedCard.xEffectScript;
      playerValues.a_x_effect_speed = selectedCard.xEffectSpeed;
      playerValues.a_x_effect_is_jamming = selectedCard.xEffectIsJamming;
      playerValues.a_x_effect_changes_attack = selectedCard.xEffectChangesAttack;
      playerValues.a_speciality = selectedCard.specialty as Specialty;

      // Set base snapshot to current values (these are the new base stats with penalties)
      playerValues.a_base_c_power = playerValues.a_c_power;
      playerValues.a_base_t_power = playerValues.a_t_power;
      playerValues.a_base_x_power = playerValues.a_x_power;
      playerValues.a_base_hp = playerValues.a_hp;
      playerValues.a_base_speciality = playerValues.a_speciality;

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
        this.broadcastCommand(
          `ui|${this.generateCommandId()}|move-card|${turn}|active|hand-${selectedSlot}`
        );

        handState.set(selectedSlot, selectedCard);
        activeState.pop();

        // Reset visual values
        playerValues.a_name = "";
        playerValues.a_level = "";
        playerValues.a_penalty = null;
        playerValues.a_hp = 0;
        playerValues.a_c_power = 0;
        playerValues.a_c_attack = null;
        playerValues.a_t_power = 0;
        playerValues.a_t_attack = null;
        playerValues.a_x_power = 0;
        playerValues.a_x_attack = null;
        playerValues.a_x_effect = null;
        playerValues.a_speciality = null;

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
    const handState = this.state.cards[turn].hand;
    const dpState = this.state.cards[turn].dp;
    const activeState = this.state.cards[turn].active;
    const playerValues = this.state.values[turn];

    const totalDp = playerValues.dp_total;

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
            this.broadcastCommand(
              `ui|${this.generateCommandId()}|move-card|${turn}|hand-${dpSlot}|dp`
            );

            // Add to DP pile
            dpState.push(dpCard);
            handState.delete(dpSlot);

            // Update DP values (cap at 90)
            playerValues.dp_total = Math.min(
              playerValues.dp_total + dpCard.dpb,
              90
            );
            playerValues.dp_count = dpState.length;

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
            this.broadcastCommand(
              `ui|${this.generateCommandId()}|move-card|${turn}|hand-${evolveSlot}|active`
            );

            // Stack new digimon on top of active
            activeState.push(evolveCard);
            handState.delete(evolveSlot);

            // Update stats - penalty is based on ORIGINAL digimon level, not evolved form
            // The first card in the active stack is the original digimon
            const originalLevel = activeState[0]!.level;
            // Don't update a_penalty - it stays the same as when originally selected
            playerValues.a_name = evolveCard.name;
            playerValues.a_level = evolveCard.level;
            playerValues.a_hp = this.applyPenaltyModifier(
              evolveCard.hp,
              originalLevel
            );
            playerValues.a_c_power = this.applyPenaltyModifier(
              evolveCard.cPow,
              originalLevel
            );
            playerValues.a_c_attack = evolveCard.cAttack;
            playerValues.a_t_power = this.applyPenaltyModifier(
              evolveCard.tPow,
              originalLevel
            );
            playerValues.a_t_attack = evolveCard.tAttack;
            playerValues.a_x_power = this.applyPenaltyModifier(
              evolveCard.xPow,
              originalLevel
            );
            playerValues.a_x_attack = evolveCard.xAttack;
            playerValues.a_x_effect = evolveCard.xEffect;
            playerValues.a_x_effect_script = evolveCard.xEffectScript;
            playerValues.a_x_effect_speed = evolveCard.xEffectSpeed;
            playerValues.a_x_effect_is_jamming = evolveCard.xEffectIsJamming;
            playerValues.a_x_effect_changes_attack = evolveCard.xEffectChangesAttack;
            playerValues.a_speciality = evolveCard.specialty as Specialty;

            // Set base snapshot to current values (these are the new base stats with penalties from original level)
            playerValues.a_base_c_power = playerValues.a_c_power;
            playerValues.a_base_t_power = playerValues.a_t_power;
            playerValues.a_base_x_power = playerValues.a_x_power;
            playerValues.a_base_hp = playerValues.a_hp;
            playerValues.a_base_speciality = playerValues.a_speciality;

            // Broadcast state values (includes hand_cards sync and updated active stats)
            this.broadcastStateValues();

            this.sendServerCommand(
              turn,
              `ui|${this.generateCommandId()}|dialog|${turn}|System|Digivolved to ${
                evolveCard.name
              }!`
            );
          }
        }
      }
    }

    // TODO: Step 3: Handle digivolve option cards (advanced mechanic for future implementation)

    // Proceed to next phase
    await this.battleEndPreparationPhase();
  }

  private async battleEndPreparationPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;
    const idleActiveState = this.state.cards[idle].active;

    // Check if idle player has no active digimon
    if (idleActiveState.length === 0) {
      // Idle player hasn't prepared yet, switch to them
      console.log(
        `[BattleServer ${this.id}] Switching to ${idle} for preparation phase`
      );

      // Switch turn
      this.switchTurn(turn);

      // Start their preparation phase (drawing cards)
      await this.battleDrawingPhase();
    } else {
      // Both players have active digimon, proceed to battle
      console.log(
        `[BattleServer ${this.id}] Both players ready, starting battle phase`
      );
      await this.battleSelectAttackPhase();
    }
  }

  private async battleSelectAttackPhase() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;

    // Update phase for both players
    this.state.values.p1.phase = "Select Attack";
    this.state.values.p2.phase = "Select Attack";
    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] Both players selecting attacks`);

    // Send attack command to both players and wait for responses
    const attacks = await this.sendAttackCommand();

    // Store selected attacks in state
    this.state.values.p1.a_attack = attacks.p1;
    this.state.values.p2.a_attack = attacks.p2;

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
    this.state.values[turn].phase = "Select Support";
    this.state.values[idle].phase = "Wait";
    this.broadcastStateValues();

    let turnConfirmed = false;
    while (!turnConfirmed) {
      const turnHandState = this.state.cards[turn].hand;
      const turnDeckState = this.state.cards[turn].deck;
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
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${turn}|deck|support`
          );
          this.state.cards[turn].support = turnSupportCard;
          this.state.values[turn].deck_count = turnDeckState.length;
          // Store actual card data but show as "All Or Nothing" until revealed
          this.state.values[turn].support_effect = "All Or Nothing";
          this.state.values[turn].support_effect_script = turnSupportCard.supportScript;
          this.state.values[turn].support_effect_speed = turnSupportCard.supportSpeed;
          this.state.values[turn].support_effect_is_jamming = turnSupportCard.supportEffectIsJamming;
          this.state.values[turn].support_effect_changes_attack = turnSupportCard.supportEffectChangesAttack;
          this.state.values[turn].support_card_name = "All Or Nothing";
        } else if (turnSupportSlot) {
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${turn}|hand-${turnSupportSlot}|support`
          );
          this.state.cards[turn].support = turnSupportCard;
          turnHandState.delete(turnSupportSlot);
          this.state.values[turn].support_effect = turnSupportCard.support;
          this.state.values[turn].support_effect_script = turnSupportCard.supportScript;
          this.state.values[turn].support_effect_speed = turnSupportCard.supportSpeed;
          this.state.values[turn].support_effect_is_jamming = turnSupportCard.supportEffectIsJamming;
          this.state.values[turn].support_effect_changes_attack = turnSupportCard.supportEffectChangesAttack;
          this.state.values[turn].support_card_name = turnSupportCard.name;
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
            this.state.values[turn].deck_count = turnDeckState.length;
          } else if (turnSupportSlot) {
            turnHandState.set(turnSupportSlot, turnSupportCard);
          }
          this.state.cards[turn].support = null;
          this.state.values[turn].support_effect = null;
          this.state.values[turn].support_card_name = null;
          this.broadcastStateValues();
        }
      } else {
        turnConfirmed = true; // Auto-confirm if no support selected
      }
    }

    // Idle player selects support second (can see turn player's support)
    this.state.values[turn].phase = "Wait";
    this.state.values[idle].phase = "Select Support";
    this.broadcastStateValues();

    let idleConfirmed = false;
    while (!idleConfirmed) {
      const idleHandState = this.state.cards[idle].hand;
      const idleDeckState = this.state.cards[idle].deck;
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
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${idle}|deck|support`
          );
          this.state.cards[idle].support = idleSupportCard;
          this.state.values[idle].deck_count = idleDeckState.length;
          // Store actual card data but show as "All Or Nothing" until revealed
          this.state.values[idle].support_effect = "All Or Nothing";
          this.state.values[idle].support_effect_script = idleSupportCard.supportScript;
          this.state.values[idle].support_effect_speed = idleSupportCard.supportSpeed;
          this.state.values[idle].support_effect_is_jamming = idleSupportCard.supportEffectIsJamming;
          this.state.values[idle].support_effect_changes_attack = idleSupportCard.supportEffectChangesAttack;
          this.state.values[idle].support_card_name = "All Or Nothing";
        } else if (idleSupportSlot) {
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${idle}|hand-${idleSupportSlot}|support`
          );
          this.state.cards[idle].support = idleSupportCard;
          idleHandState.delete(idleSupportSlot);
          this.state.values[idle].support_effect = idleSupportCard.support;
          this.state.values[idle].support_effect_script = idleSupportCard.supportScript;
          this.state.values[idle].support_effect_speed = idleSupportCard.supportSpeed;
          this.state.values[idle].support_effect_is_jamming = idleSupportCard.supportEffectIsJamming;
          this.state.values[idle].support_effect_changes_attack = idleSupportCard.supportEffectChangesAttack;
          this.state.values[idle].support_card_name = idleSupportCard.name;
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
            this.state.values[idle].deck_count = idleDeckState.length;
          } else if (idleSupportSlot) {
            idleHandState.set(idleSupportSlot, idleSupportCard);
          }
          this.state.cards[idle].support = null;
          this.state.values[idle].support_effect = null;
          this.state.values[idle].support_card_name = null;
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
    const playerValues = this.state.values[player];
    const opponentValues = this.state.values[opponent];
    const playerCards = this.state.cards[player];

    const ownContext: PlayerContext = {
      hp: playerValues.a_hp,
      c_power: playerValues.a_c_power,
      t_power: playerValues.a_t_power,
      x_power: playerValues.a_x_power,
      selected_attack: playerValues.a_attack,
      specialty: playerValues.a_speciality,
      level: playerValues.a_level,
      dp_count: playerValues.dp_count,
      dp_total: playerValues.dp_total,
      hand_count: playerCards.hand.size,
      deck_count: playerValues.deck_count,
      trash_count: playerValues.trash_count,
      is_countering: playerValues.a_countering,
      is_first_attack: playerValues.a_first_attack,
      is_crashing: playerValues.a_crashing,
      is_reviving: playerValues.a_reviving,
      is_absorbing: playerValues.a_absorbing,
      jamming: playerValues.a_jamming,
      support_voided: playerValues.support_voided,
      option_voided: false, // Not implemented yet
    };

    const opponentContext: PlayerContext = {
      hp: opponentValues.a_hp,
      c_power: opponentValues.a_c_power,
      t_power: opponentValues.a_t_power,
      x_power: opponentValues.a_x_power,
      selected_attack: opponentValues.a_attack,
      specialty: opponentValues.a_speciality,
      level: opponentValues.a_level,
      dp_count: opponentValues.dp_count,
      dp_total: opponentValues.dp_total,
      hand_count: this.state.cards[opponent].hand.size,
      deck_count: opponentValues.deck_count,
      trash_count: opponentValues.trash_count,
      is_countering: opponentValues.a_countering,
      is_first_attack: opponentValues.a_first_attack,
      is_crashing: opponentValues.a_crashing,
      is_reviving: opponentValues.a_reviving,
      is_absorbing: opponentValues.a_absorbing,
      jamming: opponentValues.a_jamming,
      support_voided: opponentValues.support_voided,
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
    const playerValues = this.state.values[player];
    const opponentValues = this.state.values[opponent];

    // Apply own context changes
    playerValues.a_hp = context.own.hp;
    playerValues.a_c_power = context.own.c_power;
    playerValues.a_t_power = context.own.t_power;
    playerValues.a_x_power = context.own.x_power;
    playerValues.a_attack = context.own.selected_attack;
    playerValues.a_speciality = context.own.specialty as Specialty;
    playerValues.a_countering = context.own.is_countering;
    playerValues.a_first_attack = context.own.is_first_attack;
    playerValues.a_crashing = context.own.is_crashing;
    playerValues.a_reviving = context.own.is_reviving;
    playerValues.a_absorbing = context.own.is_absorbing;
    playerValues.a_jamming = context.own.jamming;
    playerValues.support_voided = context.own.support_voided;

    // Apply opponent context changes
    opponentValues.a_hp = context.opponent.hp;
    opponentValues.a_c_power = context.opponent.c_power;
    opponentValues.a_t_power = context.opponent.t_power;
    opponentValues.a_x_power = context.opponent.x_power;
    opponentValues.a_attack = context.opponent.selected_attack;
    opponentValues.a_speciality = context.opponent.specialty as Specialty;
    opponentValues.a_countering = context.opponent.is_countering;
    opponentValues.a_first_attack = context.opponent.is_first_attack;
    opponentValues.a_crashing = context.opponent.is_crashing;
    opponentValues.a_reviving = context.opponent.is_reviving;
    opponentValues.a_absorbing = context.opponent.is_absorbing;
    opponentValues.a_jamming = context.opponent.jamming;
    opponentValues.support_voided = context.opponent.support_voided;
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
    const p1Values = this.state.values.p1;
    const p2Values = this.state.values.p2;

    console.log(`[BattleServer ${this.id}] Executing effects in priority order`);

    // STEP 1: Jamming effects - void opponent support effect
    // Turning player has priority if both have jamming
    const p1HasJamming = p1Values.a_x_effect_is_jamming || p1Values.support_effect_is_jamming;
    const p2HasJamming = p2Values.a_x_effect_is_jamming || p2Values.support_effect_is_jamming;

    if (p1HasJamming || p2HasJamming) {
      if (p1HasJamming && p2HasJamming) {
        // Both jamming - turning player gets priority
        if (turn === P1) {
          p2Values.support_effect = null;
          console.log(`[BattleServer ${this.id}] P1 jammed P2's support (both jamming, P1 turn)`);
        } else {
          p1Values.support_effect = null;
          console.log(`[BattleServer ${this.id}] P2 jammed P1's support (both jamming, P2 turn)`);
        }
      } else if (p1HasJamming) {
        p2Values.support_effect = null;
        console.log(`[BattleServer ${this.id}] P1 jammed P2's support effect`);
      } else {
        p1Values.support_effect = null;
        console.log(`[BattleServer ${this.id}] P2 jammed P1's support effect`);
      }
    }

    // Track if any deck needs shuffling after effects
    let p1DeckNeedsShuffle = false;
    let p2DeckNeedsShuffle = false;

    // Reveal "All Or Nothing" deck support cards before executing effects
    // (effect data already stored, just need to reveal the display text)
    if (p1Values.support_effect === "All Or Nothing" && this.state.cards.p1.support) {
      const actualCard = this.state.cards.p1.support;
      p1Values.support_effect = actualCard.support;
      p1Values.support_card_name = actualCard.name;
      console.log(`[BattleServer ${this.id}] P1 reveals deck support: ${actualCard.name} - ${actualCard.support}`);
    }

    if (p2Values.support_effect === "All Or Nothing" && this.state.cards.p2.support) {
      const actualCard = this.state.cards.p2.support;
      p2Values.support_effect = actualCard.support;
      p2Values.support_card_name = actualCard.name;
      console.log(`[BattleServer ${this.id}] P2 reveals deck support: ${actualCard.name} - ${actualCard.support}`);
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
    if (p1Values.a_attack === "x" && p1Values.a_x_effect_changes_attack && p1Values.a_x_effect) {
      attackChangingEffects.push({
        player: P1,
        speed: p1Values.a_x_effect_speed,
        isXEffect: true,
        effect: p1Values.a_x_effect,
        script: p1Values.a_x_effect_script,
      });
    }

    // P1 support effect
    if (p1Values.support_effect_changes_attack && p1Values.support_effect) {
      attackChangingEffects.push({
        player: P1,
        speed: p1Values.support_effect_speed,
        isXEffect: false,
        effect: p1Values.support_effect,
        script: p1Values.support_effect_script,
      });
    }

    // P2 X effect (only if X attack selected)
    if (p2Values.a_attack === "x" && p2Values.a_x_effect_changes_attack && p2Values.a_x_effect) {
      attackChangingEffects.push({
        player: P2,
        speed: p2Values.a_x_effect_speed,
        isXEffect: true,
        effect: p2Values.a_x_effect,
        script: p2Values.a_x_effect_script,
      });
    }

    // P2 support effect
    if (p2Values.support_effect_changes_attack && p2Values.support_effect) {
      attackChangingEffects.push({
        player: P2,
        speed: p2Values.support_effect_speed,
        isXEffect: false,
        effect: p2Values.support_effect,
        script: p2Values.support_effect_script,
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

      await this.debugPrompt(`${playerName} ${effectType}: ${entry.effect} Begin - OK to continue`);

      console.log(`[BattleServer ${this.id}] Executing attack-changing effect: ${entry.player} speed ${entry.speed} - ${entry.effect}`);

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

      await this.debugPrompt(`${playerName} ${effectType}: ${entry.effect} DONE - OK to continue`);
    }

    // STEP 3: X effects (only if final attack is X, excluding attack-changing ones)
    const xEffects: EffectEntry[] = [];

    // P1 X effect (if X attack and not attack-changing)
    if (p1Values.a_attack === "x" && !p1Values.a_x_effect_changes_attack && p1Values.a_x_effect) {
      xEffects.push({
        player: P1,
        speed: p1Values.a_x_effect_speed,
        isXEffect: true,
        effect: p1Values.a_x_effect,
        script: p1Values.a_x_effect_script,
      });
    }

    // P2 X effect (if X attack and not attack-changing)
    if (p2Values.a_attack === "x" && !p2Values.a_x_effect_changes_attack && p2Values.a_x_effect) {
      xEffects.push({
        player: P2,
        speed: p2Values.a_x_effect_speed,
        isXEffect: true,
        effect: p2Values.a_x_effect,
        script: p2Values.a_x_effect_script,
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

      await this.debugPrompt(`${playerName} X Effect: ${entry.effect} Begin - OK to continue`);

      console.log(`[BattleServer ${this.id}] Executing X effect: ${entry.player} speed ${entry.speed} - ${entry.effect}`);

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

      await this.debugPrompt(`${playerName} X Effect: ${entry.effect} DONE - OK to continue`);
    }

    // STEP 4: Other support effects (excluding jamming and attack-changing)
    const otherSupportEffects: EffectEntry[] = [];

    // P1 support effect
    if (
      p1Values.support_effect &&
      !p1Values.support_effect_is_jamming &&
      !p1Values.support_effect_changes_attack
    ) {
      otherSupportEffects.push({
        player: P1,
        speed: p1Values.support_effect_speed,
        isXEffect: false,
        effect: p1Values.support_effect,
        script: p1Values.support_effect_script,
      });
    }

    // P2 support effect
    if (
      p2Values.support_effect &&
      !p2Values.support_effect_is_jamming &&
      !p2Values.support_effect_changes_attack
    ) {
      otherSupportEffects.push({
        player: P2,
        speed: p2Values.support_effect_speed,
        isXEffect: false,
        effect: p2Values.support_effect,
        script: p2Values.support_effect_script,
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

      await this.debugPrompt(`${playerName} Support Effect: ${entry.effect} Begin - OK to continue`);

      console.log(`[BattleServer ${this.id}] Executing support effect: ${entry.player} speed ${entry.speed} - ${entry.effect}`);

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

      await this.debugPrompt(`${playerName} Support Effect: ${entry.effect} DONE - OK to continue`);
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

      const deckState = this.state.cards[player].deck;
      const handState = this.state.cards[player].hand;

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
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${player}|deck|hand-${emptySlots[i]}`
          );
        }
      }

      // Update deck count
      this.state.values[player].deck_count = deckState.length;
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

      const playerCards = this.state.cards[player];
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
      const sourceSize = sourceZone instanceof Map ? sourceZone.size : sourceZone.length;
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
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${player}|${from}|hand-${emptySlots[i]}`
          );
        });
      } else {
        const arrayZone = targetZone as CardData[];
        movedCards.forEach((card) => {
          arrayZone.push(card);
          this.broadcastCommand(
            `ui|${this.generateCommandId()}|move-card|${player}|${from}|${to}`
          );
        });
      }

      // Track if deck needs shuffle
      if (to === "deck") deckNeedsShuffle = true;

      // Update counts
      if (from === "deck" || to === "deck")
        this.state.values[player].deck_count = playerCards.deck.length;
      if (from === "trash" || to === "trash")
        this.state.values[player].trash_count = playerCards.trash.length;
      if (from === "dp" || to === "dp") {
        this.state.values[player].dp_count = playerCards.dp.length;
        this.state.values[player].dp_total = playerCards.dp.reduce(
          (sum, card) => sum + card.dpb,
          0
        );
      }

      this.broadcastStateValues();

      console.log(`[BattleServer ${this.id}] Moved ${count} cards from ${from} to ${to}`);
      return { success: true, deckNeedsShuffle };
    }

    console.log(`[BattleServer ${this.id}] Unknown command type: ${commandType}`);
    return { success: false, deckNeedsShuffle: false };
  }

  /**
   * Shuffle a player's deck using Fisher-Yates algorithm
   * @param player - Player whose deck to shuffle
   */
  private shuffleDeck(player: typeof P1 | typeof P2) {
    const deck = this.state.cards[player].deck;

    // Fisher-Yates shuffle
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i] as any, deck[j] as any] = [deck[j], deck[i]];
    }

    console.log(`[BattleServer ${this.id}] ${player} deck shuffled`);

    // Broadcast shuffle event to clients
    this.broadcastCommand(`ui|${this.generateCommandId()}|shuffle-deck|${player}`);
  }

  private async battleCalculation() {
    const turn = this.currentTurn!;
    const idle = this.idleTurn!;

    // Take snapshot of base stats before battle effects are applied
    this.snapshotBaseStats();

    // Execute all effects in proper priority order
    await this.executeEffects();

    // Update phase
    this.state.values.p1.phase = "Battle!";
    this.state.values.p2.phase = "Battle!";
    this.broadcastStateValues();

    console.log(`[BattleServer ${this.id}] Calculating battle results`);

    // Get attack selections and battle flags
    const p1Attack = this.state.values.p1.a_attack!;
    const p2Attack = this.state.values.p2.a_attack!;
    const p1Values = this.state.values.p1;
    const p2Values = this.state.values.p2;

    // Get attack powers (already modified by effects during executeEffects())
    let p1Power = this.getAttackPower(P1, p1Attack);
    let p2Power = this.getAttackPower(P2, p2Attack);

    console.log(
      `[BattleServer ${this.id}] Attack Power after effects - P1: ${p1Power}, P2: ${p2Power}`
    );

    // Check for a_crashing flag (replaces attack power with current HP)
    if (p1Values.a_crashing) {
      p1Power = p1Values.a_hp;
      console.log(`[BattleServer ${this.id}] P1 is crashing! Power = ${p1Power} (current HP)`);
    }
    if (p2Values.a_crashing) {
      p2Power = p2Values.a_hp;
      console.log(`[BattleServer ${this.id}] P2 is crashing! Power = ${p2Power} (current HP)`);
    }

    // Check for a_countering flags - complex logic
    const p1Countering = p1Values.a_countering.length > 0;
    const p2Countering = p2Values.a_countering.length > 0;
    const p1CountersP2 = p1Countering && p1Values.a_countering.includes(p2Attack);
    const p2CountersP1 = p2Countering && p2Values.a_countering.includes(p1Attack);

    // If both are countering, both attacks are voided
    if (p1Countering && p2Countering) {
      console.log(`[BattleServer ${this.id}] Both players countering - both attacks voided!`);
      this.sendServerCommand(P1, `ui|${this.generateCommandId()}|dialog|p1|System|Both countering! Attacks voided!`);
      this.sendServerCommand(P2, `ui|${this.generateCommandId()}|dialog|p2|System|Both countering! Attacks voided!`);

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
      console.log(`[BattleServer ${this.id}] P1 countering P2's attack! P1 will attack with ${p1Power}`);
    } else if (p2CountersP1) {
      firstAttacker = P1; // P1 attacks first but takes 0 damage
      secondAttacker = P2; // P2 counters with P1's power
      p2Power = p1Power; // P2 uses P1's power
      console.log(`[BattleServer ${this.id}] P2 countering P1's attack! P2 will attack with ${p2Power}`);
    }
    // If countering but opponent's attack is not in list, attack fails
    else if (p1Countering && !p1CountersP2) {
      p1Power = 0;
      console.log(`[BattleServer ${this.id}] P1 countering failed - opponent not using expected attack`);
      firstAttacker = turn;
      secondAttacker = idle;
    } else if (p2Countering && !p2CountersP1) {
      p2Power = 0;
      console.log(`[BattleServer ${this.id}] P2 countering failed - opponent not using expected attack`);
      firstAttacker = turn;
      secondAttacker = idle;
    }
    // Check a_first_attack flag
    else if (p1Values.a_first_attack && !p2Values.a_first_attack) {
      firstAttacker = P1;
      secondAttacker = P2;
      console.log(`[BattleServer ${this.id}] P1 attacks first (first attack flag)`);
    } else if (p2Values.a_first_attack && !p1Values.a_first_attack) {
      firstAttacker = P2;
      secondAttacker = P1;
      console.log(`[BattleServer ${this.id}] P2 attacks first (first attack flag)`);
    }
    // Both have first_attack or neither - use turn order
    else {
      firstAttacker = turn;
      secondAttacker = idle;
      console.log(`[BattleServer ${this.id}] Normal turn order - ${firstAttacker} attacks first`);
    }

    const firstPower = firstAttacker === P1 ? p1Power : p2Power;
    const secondPower = firstAttacker === P1 ? p2Power : p1Power;
    const firstValues = this.state.values[firstAttacker];
    const secondValues = this.state.values[secondAttacker];

    // Show battle animation
    this.sendServerCommand(
      P1,
      `ui|${this.generateCommandId()}|dialog|p1|System|P1 attacks with ${p1Power} power!`
    );
    this.sendServerCommand(
      P2,
      `ui|${this.generateCommandId()}|dialog|p2|System|P2 attacks with ${p2Power} power!`
    );

    // First attacker attacks
    const firstAttackerName = firstAttacker.toUpperCase();
    const firstAttackName = firstAttacker === P1 ? this.state.values.p1.a_c_attack || this.state.values.p1.a_t_attack || this.state.values.p1.a_x_attack : this.state.values.p2.a_c_attack || this.state.values.p2.a_t_attack || this.state.values.p2.a_x_attack;

    await this.debugPrompt(`${firstAttackerName} Attack (${firstAttackName}) Begin - OK to continue`);

    let damageDealt = firstPower;
    const isCountered = (firstAttacker === P1 && p2CountersP1) || (firstAttacker === P2 && p1CountersP2);

    if (isCountered) {
      // Countered attack deals 0 damage
      damageDealt = 0;
      console.log(`[BattleServer ${this.id}] ${firstAttacker}'s attack was countered - 0 damage`);
    } else {
      secondValues.a_hp = Math.max(0, secondValues.a_hp - damageDealt);
      console.log(`[BattleServer ${this.id}] ${secondAttacker} takes ${damageDealt} damage, HP: ${secondValues.a_hp}`);

      // Handle a_absorbing (heal for damage dealt, capped to opponent's remaining HP before damage)
      if (firstValues.a_absorbing) {
        const healAmount = Math.min(damageDealt, secondValues.a_hp + damageDealt);
        firstValues.a_hp += healAmount;
        console.log(`[BattleServer ${this.id}] ${firstAttacker} absorbs ${healAmount} HP (total: ${firstValues.a_hp})`);
      }
    }

    // Handle a_crashing (after dealing damage, set HP to 10)
    if (firstValues.a_crashing && !isCountered) {
      firstValues.a_hp = 10;
      console.log(`[BattleServer ${this.id}] ${firstAttacker} crashed! HP set to 10`);
    }

    await this.debugPrompt(`${firstAttackerName} Attack (${firstAttackName}) END - OK to continue`);

    const secondKO = secondValues.a_hp === 0;

    // If second defender survives, they counter-attack
    if (!secondKO) {
      this.broadcastStateValues();

      // Second attacker attacks
      const secondAttackerName = secondAttacker.toUpperCase();
      const secondAttackName = secondAttacker === P1 ? this.state.values.p1.a_c_attack || this.state.values.p1.a_t_attack || this.state.values.p1.a_x_attack : this.state.values.p2.a_c_attack || this.state.values.p2.a_t_attack || this.state.values.p2.a_x_attack;

      await this.debugPrompt(`${secondAttackerName} Attack (${secondAttackName}) Begin - OK to continue`);

      damageDealt = secondPower;
      const isCountered2 = (secondAttacker === P1 && p2CountersP1) || (secondAttacker === P2 && p1CountersP2);

      if (isCountered2) {
        // Countered attack deals 0 damage
        damageDealt = 0;
        console.log(`[BattleServer ${this.id}] ${secondAttacker}'s attack was countered - 0 damage`);
      } else {
        firstValues.a_hp = Math.max(0, firstValues.a_hp - damageDealt);
        console.log(`[BattleServer ${this.id}] ${firstAttacker} takes ${damageDealt} damage (counter), HP: ${firstValues.a_hp}`);

        // Handle a_absorbing
        if (secondValues.a_absorbing) {
          const healAmount = Math.min(damageDealt, firstValues.a_hp + damageDealt);
          secondValues.a_hp += healAmount;
          console.log(`[BattleServer ${this.id}] ${secondAttacker} absorbs ${healAmount} HP (total: ${secondValues.a_hp})`);
        }
      }

      // Handle a_crashing
      if (secondValues.a_crashing && !isCountered2) {
        secondValues.a_hp = 10;
        console.log(`[BattleServer ${this.id}] ${secondAttacker} crashed! HP set to 10`);
      }

      await this.debugPrompt(`${secondAttackerName} Attack (${secondAttackName}) END - OK to continue`);

      const firstKO = firstValues.a_hp === 0;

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
    await this.battleTurnEnd();
  }

  /**
   * Get attack power for a player based on selected attack
   */
  private getAttackPower(player: typeof P1 | typeof P2, attack: "c" | "t" | "x"): number {
    const values = this.state.values[player];
    switch (attack) {
      case "c":
        return values.a_c_power;
      case "t":
        return values.a_t_power;
      case "x":
        return values.a_x_power;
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

    const loserActiveState = this.state.cards[loser].active;
    const loserTrashState = this.state.cards[loser].trash;
    const loserArmorState = this.state.cards[loser].armors;
    const winnerValues = this.state.values[winner];
    const loserValues = this.state.values[loser];

    // Check for revival flag - if active, revive instead of trashing
    if (loserValues.a_reviving > 0) {
      console.log(`[BattleServer ${this.id}] ${loser} revives with ${loserValues.a_reviving} HP!`);

      // Give winner their win mark
      winnerValues.win_count++;

      // Set HP to revival value instead of 0
      loserValues.a_hp = loserValues.a_reviving;

      // Update base snapshot to new HP
      if (loser === P1) {
        this.state.values.p1.a_base_hp = loserValues.a_reviving;
      } else {
        this.state.values.p2.a_base_hp = loserValues.a_reviving;
      }

      // Send updated values
      this.broadcastStateValues();

      // Send win light UI command
      this.sendServerCommand(
        winner,
        `ui|${this.generateCommandId()}|win-light|${winner}|${winnerValues.win_count}`
      );

      // Show revival message
      this.broadcastCommand(
        `ui|${this.generateCommandId()}|dialog|${loser}|System|Revived with ${loserValues.a_reviving} HP!`
      );

      // Check for game over (3 wins)
      if (winnerValues.win_count >= 3) {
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
        // Find first empty armor slot
        let nextSlot = 1;
        while (loserArmorState.has(nextSlot)) {
          nextSlot++;
        }
        loserArmorState.set(nextSlot, armorCard);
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
    winnerValues.win_count++;

    // Reset loser's active values
    loserValues.a_name = "";
    loserValues.a_level = "";
    loserValues.a_hp = 0;
    loserValues.a_c_power = 0;
    loserValues.a_c_attack = null;
    loserValues.a_t_power = 0;
    loserValues.a_t_attack = null;
    loserValues.a_x_power = 0;
    loserValues.a_x_attack = null;
    loserValues.a_x_effect = null;
    loserValues.a_attack = null;
    loserValues.a_speciality = null;
    loserValues.a_penalty = null;
    loserValues.trash_count = loserTrashState.length;

    // Visual move to trash for BOTH players (for animation)
    this.broadcastCommand(
      `ui|${this.generateCommandId()}|move-card|${loser}|active|trash`
    );

    // Send updated values
    this.broadcastStateValues();

    // Send win light UI command
    this.sendServerCommand(
      winner,
      `ui|${this.generateCommandId()}|win-light|${winner}|${
        winnerValues.win_count
      }`
    );

    // Check for game over (3 wins)
    if (winnerValues.win_count >= 3) {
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
    if (this.state.cards.p1.support) {
      const supportCard = this.state.cards.p1.support;
      this.state.cards.p1.trash.push(supportCard);
      this.state.cards.p1.support = null;

      this.state.values.p1.support_effect = null;
      this.state.values.p1.support_card_name = null;
      this.state.values.p1.trash_count = this.state.cards.p1.trash.length;

      // Visual move to trash for BOTH players (for animation)
      this.broadcastCommand(
        `ui|${this.generateCommandId()}|move-card|p1|support|trash`
      );
    }

    // P2 support
    if (this.state.cards.p2.support) {
      const supportCard = this.state.cards.p2.support;
      this.state.cards.p2.trash.push(supportCard);
      this.state.cards.p2.support = null;

      this.state.values.p2.support_effect = null;
      this.state.values.p2.support_card_name = null;
      this.state.values.p2.trash_count = this.state.cards.p2.trash.length;

      // Visual move to trash for BOTH players (for animation)
      this.broadcastCommand(
        `ui|${this.generateCommandId()}|move-card|p2|support|trash`
      );
    }

    // Send updated values
    this.broadcastStateValues();
  }

  private async battleTurnEnd() {
    console.log(`[BattleServer ${this.id}] Turn ending, switching players`);

    // Reset stats to base values (removes temporary battle effects, preserves penalties)
    this.resetToBaseStats();

    // Reset battle flags for both players
    this.state.values.p1.a_countering = [];
    this.state.values.p1.a_reviving = 0;
    this.state.values.p1.a_first_attack = false;
    this.state.values.p1.a_crashing = false;
    this.state.values.p1.a_absorbing = false;
    this.state.values.p1.a_jamming = false;

    this.state.values.p2.a_countering = [];
    this.state.values.p2.a_reviving = 0;
    this.state.values.p2.a_first_attack = false;
    this.state.values.p2.a_crashing = false;
    this.state.values.p2.a_absorbing = false;
    this.state.values.p2.a_jamming = false;

    // Reset attack selections
    this.state.values.p1.a_attack = null;
    this.state.values.p2.a_attack = null;

    console.log(`[BattleServer ${this.id}] Battle flags and attack selections reset`);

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
    this.stateHelpers.p1.syncHandCards();
    this.stateHelpers.p1.syncCardIds();
    this.state.values.p1.hand_cards = this.stateHelpers.p1.handCards;
    this.state.values.p1.a_card_id = this.state.cards.p1.active[0]?.number || null;
    this.state.values.p1.support_card_id = this.state.cards.p1.support?.number || null;
    this.state.values.p1.dp_top_card_id = this.stateHelpers.p1.dpTopCardId;
    this.state.values.p1.trash_top_card_id = this.stateHelpers.p1.trashTopCardId;

    this.stateHelpers.p2.syncHandCards();
    this.stateHelpers.p2.syncCardIds();
    this.state.values.p2.hand_cards = this.stateHelpers.p2.handCards;
    this.state.values.p2.a_card_id = this.state.cards.p2.active[0]?.number || null;
    this.state.values.p2.support_card_id = this.state.cards.p2.support?.number || null;
    this.state.values.p2.dp_top_card_id = this.stateHelpers.p2.dpTopCardId;
    this.state.values.p2.trash_top_card_id = this.stateHelpers.p2.trashTopCardId;

    // Send all values to both player
    this.sendServerCommand(
      P1,
      `ui|${this.generateCommandId()}|set-value|${P1}|${JSON.stringify(
        this.state.values
      )}`
    );

    this.sendServerCommand(
      P2,
      `ui|${this.generateCommandId()}|set-value|${P2}|${JSON.stringify(
        this.state.values
      )}`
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
    this.state.cards.p1.deck = this.shuffle(this.players.p1.deck_cards);
    this.state.cards.p2.deck = this.shuffle(this.players.p2.deck_cards);

    // Sync deck values
    this.state.values.p1.deck_count = this.state.cards.p1.deck.length;
    this.state.values.p2.deck_count = this.state.cards.p2.deck.length;

    // Emit battle begin event
    this.emit("battleBegin", {
      battleId: this.id,
    });

    // Step 1. Choose randomly who will start 1st attack
    this.switchTurn(); // Randomly select first player

    // Set values
    this.broadcastStateValues();

    // Notify both clients
    this.sendServerCommand(
      this.currentTurn!,
      `ui|${this.generateCommandId()}|dialog|${
        this.currentTurn
      }:System:You Has First Turn`
    );

    this.sendServerCommand(
      this.idleTurn!,
      `ui|${this.generateCommandId()}|dialog|${this.idleTurn}|System|${
        this.players[this.currentTurn!].name
      } Has First Turn`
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
