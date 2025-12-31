import { Player } from "./Player";
import { PlayerDeck } from "./PlayerDeck";
import { BattlePlayer, type AttackType } from "./BattlePlayer";
import { masterCards } from "./MasterCards";

/**
 * Battle phases
 */
type BattlePhase =
  | "pre_battle"
  | "draw"
  | "select_digimon"
  | "digivolve"
  | "battle"
  | "support"
  | "calculate"
  | "ended";

/**
 * Manages a battle between two players.
 * Handles turn order, phases, and win conditions.
 */
class BattleArena {
  readonly player1: BattlePlayer;
  readonly player2: BattlePlayer;

  /** Index of current turn player (0 or 1) */
  private _currentTurn: 0 | 1;
  /** Index of player who goes first */
  private _firstPlayer: 0 | 1;
  /** Current battle phase */
  private _phase: BattlePhase;
  /** Current round number */
  private _round: number;
  /** Is this the first turn of the round */
  private _isFirstTurnOfRound: boolean;
  /** Points needed to win */
  readonly winScore: number;

  /**
   * Creates a BattleArena
   * @param player1 - First player
   * @param deck1 - First player's selected deck
   * @param player2 - Second player
   * @param deck2 - Second player's selected deck
   * @param winScore - Points needed to win (default: 3)
   */
  constructor(
    player1: Player,
    deck1: PlayerDeck,
    player2: Player,
    deck2: PlayerDeck,
    winScore: number = 3
  ) {
    this.player1 = new BattlePlayer(player1, deck1);
    this.player2 = new BattlePlayer(player2, deck2);

    // Randomly select first player
    this._firstPlayer = Math.random() < 0.5 ? 0 : 1;
    this._currentTurn = this._firstPlayer;
    this._phase = "pre_battle";
    this._round = 1;
    this._isFirstTurnOfRound = true;
    this.winScore = winScore;
  }

  // ============ Getters ============

  get currentTurn(): 0 | 1 {
    return this._currentTurn;
  }

  get currentPlayer(): BattlePlayer {
    return this._currentTurn === 0 ? this.player1 : this.player2;
  }

  get opponent(): BattlePlayer {
    return this._currentTurn === 0 ? this.player2 : this.player1;
  }

  get phase(): BattlePhase {
    return this._phase;
  }

  get round(): number {
    return this._round;
  }

  get isFirstTurnOfRound(): boolean {
    return this._isFirstTurnOfRound;
  }

  get winner(): BattlePlayer | null {
    if (this.player1.score >= this.winScore) return this.player1;
    if (this.player2.score >= this.winScore) return this.player2;
    return null;
  }

  get isGameOver(): boolean {
    return this.winner !== null || this._phase === "ended";
  }

  // ============ Phase Management ============

  /**
   * Starts the battle (pre-battle phase)
   */
  startBattle(): void {
    this._phase = "draw";

    // Initial draw for both players
    this.player1.drawToFull();
    this.player2.drawToFull();
  }

  /**
   * Advances to the next phase
   */
  nextPhase(): void {
    switch (this._phase) {
      case "pre_battle":
        this._phase = "draw";
        break;
      case "draw":
        this._phase = "select_digimon";
        break;
      case "select_digimon":
        this._phase = "digivolve";
        break;
      case "digivolve":
        // Check if we need to switch to opponent
        if (this.shouldSwitchToOpponent()) {
          this.switchTurn();
          this._phase = "draw";
        } else if (this.bothPlayersHaveDigimon()) {
          this._phase = "battle";
        } else {
          // Return to first player if first round
          if (this._isFirstTurnOfRound) {
            this._isFirstTurnOfRound = false;
            this.switchTurn();
            this._phase = "draw";
          }
        }
        break;
      case "battle":
        this._phase = "support";
        break;
      case "support":
        this._phase = "calculate";
        break;
      case "calculate":
        // After calculation, either continue or end
        if (this.isGameOver) {
          this._phase = "ended";
        } else {
          this._round++;
          this._isFirstTurnOfRound = true;
          this.switchTurn();
          this._phase = "draw";
        }
        break;
    }
  }

  /**
   * Checks if turn should switch to opponent
   */
  private shouldSwitchToOpponent(): boolean {
    // Switch if current player has digimon but opponent doesn't
    return this.currentPlayer.hasActiveDigimon && !this.opponent.hasActiveDigimon;
  }

  /**
   * Checks if both players have active digimon
   */
  bothPlayersHaveDigimon(): boolean {
    return this.player1.hasActiveDigimon && this.player2.hasActiveDigimon;
  }

  /**
   * Switches turn to the other player
   */
  switchTurn(): void {
    this._currentTurn = this._currentTurn === 0 ? 1 : 0;
  }

  // ============ Draw Phase ============

  /**
   * Current player draws to full hand
   * @returns Number of cards drawn
   */
  drawPhase(): number {
    if (this._phase !== "draw") return 0;
    return this.currentPlayer.drawToFull();
  }

  /**
   * Current player discards and redraws
   * @returns Number of cards drawn
   */
  discardAndRedraw(): number {
    if (this._phase !== "draw") return 0;
    return this.currentPlayer.discardAndRedraw();
  }

  // ============ Select Digimon Phase ============

  /**
   * Current player sets active digimon
   * @param cardId - The digimon card ID
   */
  setActiveDigimon(cardId: string): boolean {
    if (this._phase !== "select_digimon") return false;
    return this.currentPlayer.setActiveDigimon(cardId);
  }

  /**
   * Current player armor digivolves
   * @param armorCardId - The armor form card ID
   */
  armorDigivolve(armorCardId: string): boolean {
    if (this._phase !== "select_digimon") return false;
    return this.currentPlayer.armorDigivolve(armorCardId);
  }

  // ============ Digivolve Phase ============

  /**
   * Current player adds card to DP slot
   * @param cardId - The card ID to add
   */
  addToDp(cardId: string): boolean {
    if (this._phase !== "digivolve") return false;
    return this.currentPlayer.addToDpSlot(cardId);
  }

  /**
   * Current player digivolves to new digimon
   * @param cardId - The digimon card ID
   */
  digivolve(cardId: string): boolean {
    if (this._phase !== "digivolve") return false;
    return this.currentPlayer.digivolve(cardId);
  }

  // ============ Battle Phase ============

  /**
   * Sets attack type for a player
   * @param playerIndex - Player index (0 or 1)
   * @param attack - Attack type
   */
  setAttack(playerIndex: 0 | 1, attack: AttackType): void {
    if (this._phase !== "battle") return;
    const player = playerIndex === 0 ? this.player1 : this.player2;
    player.selectedAttack = attack;
  }

  /**
   * Checks if both players have selected attacks
   */
  bothPlayersSelectedAttack(): boolean {
    return this.player1.selectedAttack !== null && this.player2.selectedAttack !== null;
  }

  // ============ Support Phase ============

  /**
   * Player sets support card from hand
   * @param playerIndex - Player index
   * @param cardId - Card ID to use
   */
  setSupportFromHand(playerIndex: 0 | 1, cardId: string): boolean {
    if (this._phase !== "support") return false;
    const player = playerIndex === 0 ? this.player1 : this.player2;
    return player.setSupportFromHand(cardId);
  }

  /**
   * Player sets support card from deck
   * @param playerIndex - Player index
   */
  setSupportFromDeck(playerIndex: 0 | 1): boolean {
    if (this._phase !== "support") return false;
    const player = playerIndex === 0 ? this.player1 : this.player2;
    return player.setSupportFromDeck();
  }

  // ============ Calculate Phase ============

  /**
   * Calculates and applies battle damage
   * @returns Battle result information
   */
  calculateBattle(): BattleResult {
    const result: BattleResult = {
      attacker: this.currentPlayer,
      defender: this.opponent,
      attackerDamage: 0,
      defenderDamage: 0,
      attackerKo: false,
      defenderKo: false,
      attackerPower: 0,
      defenderPower: 0,
      attackerSupport: 0,
      defenderSupport: 0,
    };

    // Calculate base attack powers
    result.attackerPower = this.currentPlayer.getAttackPower();
    result.defenderPower = this.opponent.getAttackPower();

    // Add support effects
    result.attackerSupport = this.calculateSupportBonus(this.currentPlayer);
    result.defenderSupport = this.calculateSupportBonus(this.opponent);

    const attackerTotal = result.attackerPower + result.attackerSupport;
    const defenderTotal = result.defenderPower + result.defenderSupport;

    // Attacker attacks first
    result.defenderDamage = attackerTotal;
    result.defenderKo = this.opponent.takeDamage(attackerTotal);

    // If defender survives, they counter-attack
    if (!result.defenderKo) {
      result.attackerDamage = defenderTotal;
      result.attackerKo = this.currentPlayer.takeDamage(defenderTotal);
    }

    // Handle KOs
    if (result.defenderKo) {
      this.opponent.koActiveDigimon();
      this.currentPlayer.score++;
    }
    if (result.attackerKo) {
      this.currentPlayer.koActiveDigimon();
      this.opponent.score++;
    }

    // Reset for next round
    this.player1.resetForNextRound();
    this.player2.resetForNextRound();

    return result;
  }

  /**
   * Calculates support card bonus
   * @param player - The battle player
   */
  private calculateSupportBonus(player: BattlePlayer): number {
    const support = player.supportCardData;
    if (!support) return 0;

    // Support speed determines bonus (simplified)
    return support.supportSpeed;
  }

  /**
   * Custom inspect for console.log
   */
  [Symbol.for("nodejs.util.inspect.custom")](): object {
    return {
      round: this._round,
      phase: this._phase,
      currentTurn: this._currentTurn === 0 ? this.player1.player.name : this.player2.player.name,
      player1Score: this.player1.score,
      player2Score: this.player2.score,
      winScore: this.winScore,
    };
  }
}

/**
 * Battle calculation result
 */
interface BattleResult {
  attacker: BattlePlayer;
  defender: BattlePlayer;
  attackerPower: number;
  defenderPower: number;
  attackerSupport: number;
  defenderSupport: number;
  attackerDamage: number;
  defenderDamage: number;
  attackerKo: boolean;
  defenderKo: boolean;
}

export { BattleArena };
export type { BattlePhase, BattleResult };
