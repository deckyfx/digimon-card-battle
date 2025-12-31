import { Player } from "./Player";
import { PlayerDeck } from "./PlayerDeck";
import { masterCards, type Card } from "./MasterCards";

/**
 * Attack type selection for battle
 */
type AttackType = "circle" | "triangle" | "cross";

/**
 * Represents a player's state during battle.
 * Manages hand, deck pile, trash pile, active digimon, DP slots, and support.
 */
class BattlePlayer {
  readonly player: Player;
  readonly deck: PlayerDeck;

  /** Cards in hand (max 5) */
  private _hand: string[];
  /** Remaining cards in deck */
  private _deckPile: string[];
  /** Discarded cards */
  private _trashPile: string[];
  /** Currently active digimon card ID */
  private _activeDigimon: string | null;
  /** Current HP of active digimon */
  private _currentHp: number;
  /** Digivolve point slots (max 8) */
  private _dpSlots: string[];
  /** Support card for current battle */
  private _supportCard: string | null;
  /** Battle score (KO count) */
  score: number;
  /** Selected attack type for current battle */
  selectedAttack: AttackType | null;

  static readonly MAX_HAND_SIZE = 5;
  static readonly MAX_DP_SLOTS = 8;

  /**
   * Creates a BattlePlayer from a Player and their selected deck
   * @param player - The player
   * @param deck - The selected deck for battle
   */
  constructor(player: Player, deck: PlayerDeck) {
    this.player = player;
    this.deck = deck;

    this._hand = [];
    this._deckPile = this.shuffleDeck([...deck.cards]);
    this._trashPile = [];
    this._activeDigimon = null;
    this._currentHp = 0;
    this._dpSlots = [];
    this._supportCard = null;
    this.score = 0;
    this.selectedAttack = null;
  }

  /**
   * Shuffles an array using Fisher-Yates algorithm
   */
  private shuffleDeck(cards: string[]): string[] {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = cards[i]!;
      cards[i] = cards[j]!;
      cards[j] = temp;
    }
    return cards;
  }

  // ============ Getters ============

  get hand(): string[] {
    return [...this._hand];
  }

  get deckPile(): string[] {
    return [...this._deckPile];
  }

  get trashPile(): string[] {
    return [...this._trashPile];
  }

  get activeDigimon(): string | null {
    return this._activeDigimon;
  }

  get activeDigimonCard(): Card | undefined {
    return this._activeDigimon ? masterCards.cardByNum(this._activeDigimon) : undefined;
  }

  get currentHp(): number {
    return this._currentHp;
  }

  get dpSlots(): string[] {
    return [...this._dpSlots];
  }

  get supportCard(): string | null {
    return this._supportCard;
  }

  get supportCardData(): Card | undefined {
    return this._supportCard ? masterCards.cardByNum(this._supportCard) : undefined;
  }

  get hasActiveDigimon(): boolean {
    return this._activeDigimon !== null;
  }

  get isHandFull(): boolean {
    return this._hand.length >= BattlePlayer.MAX_HAND_SIZE;
  }

  get isDeckEmpty(): boolean {
    return this._deckPile.length === 0;
  }

  get totalDp(): number {
    return this._dpSlots.reduce((sum, cardId) => {
      const card = masterCards.cardByNum(cardId);
      return sum + (card?.dpb ?? 0);
    }, 0);
  }

  /**
   * Gets digimon cards in hand
   */
  get digimonInHand(): string[] {
    return this._hand.filter((cardId) => {
      const card = masterCards.cardByNum(cardId);
      return card?.isDigimon ?? false;
    });
  }

  /**
   * Gets option cards in hand
   */
  get optionInHand(): string[] {
    return this._hand.filter((cardId) => {
      const card = masterCards.cardByNum(cardId);
      return card?.isOption ?? false;
    });
  }

  // ============ Draw Phase ============

  /**
   * Draws cards until hand is full (5 cards)
   * @returns Number of cards drawn
   */
  drawToFull(): number {
    let drawn = 0;
    while (this._hand.length < BattlePlayer.MAX_HAND_SIZE && this._deckPile.length > 0) {
      const card = this._deckPile.shift();
      if (card) {
        this._hand.push(card);
        drawn++;
      }
    }
    return drawn;
  }

  /**
   * Discards entire hand and draws 5 new cards
   * @returns Number of cards drawn
   */
  discardAndRedraw(): number {
    // Move hand to trash
    this._trashPile.push(...this._hand);
    this._hand = [];

    // Draw new hand
    return this.drawToFull();
  }

  // ============ Digimon Phase ============

  /**
   * Sets a digimon from hand as the active digimon
   * @param cardId - The card ID to set as active
   * @returns true if successful
   */
  setActiveDigimon(cardId: string): boolean {
    const index = this._hand.indexOf(cardId);
    if (index === -1) return false;

    const card = masterCards.cardByNum(cardId);
    if (!card?.isDigimon) return false;

    // Remove from hand
    this._hand.splice(index, 1);

    // If there was a previous active digimon, send to trash
    if (this._activeDigimon) {
      this._trashPile.push(this._activeDigimon);
    }

    this._activeDigimon = cardId;
    this._currentHp = card.hp;

    // Clear DP slots when setting new digimon
    this._trashPile.push(...this._dpSlots);
    this._dpSlots = [];

    return true;
  }

  /**
   * Checks if active digimon can armor digivolve
   */
  canArmorDigivolve(): boolean {
    if (!this._activeDigimon) return false;
    return masterCards.isPartnerWithArmors(this._activeDigimon);
  }

  /**
   * Gets available armor forms for active digimon
   */
  getAvailableArmors(): string[] {
    if (!this._activeDigimon) return [];
    return masterCards.getPartnerArmors(this._activeDigimon);
  }

  /**
   * Armor digivolve to a specific armor form
   * @param armorCardId - The armor card ID to digivolve to
   * @returns true if successful
   */
  armorDigivolve(armorCardId: string): boolean {
    if (!this.canArmorDigivolve()) return false;

    const availableArmors = this.getAvailableArmors();
    if (!availableArmors.includes(armorCardId)) return false;

    const armorCard = masterCards.cardByNum(armorCardId);
    if (!armorCard) return false;

    // Keep current digimon in DP slot (counts as DP)
    if (this._activeDigimon && this._dpSlots.length < BattlePlayer.MAX_DP_SLOTS) {
      this._dpSlots.push(this._activeDigimon);
    }

    this._activeDigimon = armorCardId;
    this._currentHp = armorCard.hp;

    return true;
  }

  // ============ Digivolve Phase ============

  /**
   * Adds a card from hand to DP slot
   * @param cardId - The card ID to add to DP
   * @returns true if successful
   */
  addToDpSlot(cardId: string): boolean {
    if (this._dpSlots.length >= BattlePlayer.MAX_DP_SLOTS) return false;

    const index = this._hand.indexOf(cardId);
    if (index === -1) return false;

    this._hand.splice(index, 1);
    this._dpSlots.push(cardId);
    return true;
  }

  /**
   * Checks if player has enough DP to digivolve to a card
   * @param cardId - The digimon card ID to check
   */
  canDigivolveTo(cardId: string): boolean {
    const card = masterCards.cardByNum(cardId);
    if (!card?.isDigimon) return false;
    return this.totalDp >= card.dpr;
  }

  /**
   * Digivolve to a new digimon from hand using accumulated DP
   * @param cardId - The digimon card ID to digivolve to
   * @returns true if successful
   */
  digivolve(cardId: string): boolean {
    if (!this.canDigivolveTo(cardId)) return false;

    const index = this._hand.indexOf(cardId);
    if (index === -1) return false;

    const card = masterCards.cardByNum(cardId);
    if (!card) return false;

    // Remove from hand
    this._hand.splice(index, 1);

    // Send current active digimon and all DP cards to trash
    if (this._activeDigimon) {
      this._trashPile.push(this._activeDigimon);
    }
    this._trashPile.push(...this._dpSlots);
    this._dpSlots = [];

    // Set new active digimon
    this._activeDigimon = cardId;
    this._currentHp = card.hp;

    return true;
  }

  // ============ Support Phase ============

  /**
   * Sets a support card from hand
   * @param cardId - The card ID to use as support
   * @returns true if successful
   */
  setSupportFromHand(cardId: string): boolean {
    const index = this._hand.indexOf(cardId);
    if (index === -1) return false;

    this._hand.splice(index, 1);
    this._supportCard = cardId;
    return true;
  }

  /**
   * Sets a support card from top of deck
   * @returns true if successful
   */
  setSupportFromDeck(): boolean {
    if (this._deckPile.length === 0) return false;

    const card = this._deckPile.shift();
    if (card) {
      this._supportCard = card;
      return true;
    }
    return false;
  }

  /**
   * Clears support card (sends to trash)
   */
  clearSupport(): void {
    if (this._supportCard) {
      this._trashPile.push(this._supportCard);
      this._supportCard = null;
    }
  }

  // ============ Battle Phase ============

  /**
   * Gets the attack power for selected attack type
   */
  getAttackPower(): number {
    const card = this.activeDigimonCard;
    if (!card || !this.selectedAttack) return 0;

    switch (this.selectedAttack) {
      case "circle":
        return card.cPow;
      case "triangle":
        return card.tPow;
      case "cross":
        return card.xPow;
    }
  }

  /**
   * Gets the attack name for selected attack type
   */
  getAttackName(): string {
    const card = this.activeDigimonCard;
    if (!card || !this.selectedAttack) return "";

    switch (this.selectedAttack) {
      case "circle":
        return card.cAttack;
      case "triangle":
        return card.tAttack;
      case "cross":
        return card.xAttack;
    }
  }

  /**
   * Applies damage to active digimon
   * @param damage - Amount of damage to apply
   * @returns true if digimon was KO'd
   */
  takeDamage(damage: number): boolean {
    this._currentHp = Math.max(0, this._currentHp - damage);
    return this._currentHp === 0;
  }

  /**
   * KO's the active digimon (sends to trash, resets state)
   */
  koActiveDigimon(): void {
    if (this._activeDigimon) {
      this._trashPile.push(this._activeDigimon);
      this._activeDigimon = null;
      this._currentHp = 0;
    }
    // DP slots go to trash
    this._trashPile.push(...this._dpSlots);
    this._dpSlots = [];
  }

  /**
   * Resets battle state for next round
   */
  resetForNextRound(): void {
    this.selectedAttack = null;
    this.clearSupport();
  }

  /**
   * Custom inspect for console.log
   */
  [Symbol.for("nodejs.util.inspect.custom")](): object {
    return {
      player: this.player.name,
      hand: this._hand.length,
      deckPile: this._deckPile.length,
      trashPile: this._trashPile.length,
      activeDigimon: this._activeDigimon,
      currentHp: this._currentHp,
      dpSlots: this._dpSlots.length,
      totalDp: this.totalDp,
      score: this.score,
    };
  }
}

export { BattlePlayer };
export type { AttackType };
