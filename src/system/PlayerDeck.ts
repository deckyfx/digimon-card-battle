/**
 * Represents a player's deck of cards.
 * Stores only card IDs for efficiency - actual card data is resolved at runtime.
 */
class PlayerDeck {
  readonly id: string;
  name: string;
  readonly createdAt: Date;
  updatedAt: Date;
  private _cards: string[];

  /** Maximum cards allowed in a deck */
  static readonly MAX_DECK_SIZE = 30;
  /** Minimum cards required for a valid deck */
  static readonly MIN_DECK_SIZE = 15;

  /**
   * Creates a PlayerDeck instance
   * @param name - Display name for the deck
   * @param id - Unique identifier (default: auto-generated)
   */
  constructor(name: string, id?: string) {
    this.id = id ?? crypto.randomUUID();
    this.name = name;
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this._cards = [];
  }

  /**
   * Gets all card IDs in the deck (copy to prevent external mutation)
   */
  get cards(): string[] {
    return [...this._cards];
  }

  /**
   * Gets the current deck size
   */
  get size(): number {
    return this._cards.length;
  }

  /**
   * Checks if the deck is empty
   */
  get isEmpty(): boolean {
    return this._cards.length === 0;
  }

  /**
   * Checks if the deck has reached maximum capacity
   */
  get isFull(): boolean {
    return this._cards.length >= PlayerDeck.MAX_DECK_SIZE;
  }

  /**
   * Checks if the deck meets minimum size requirements
   */
  get isValid(): boolean {
    return this._cards.length >= PlayerDeck.MIN_DECK_SIZE;
  }

  /**
   * Adds a card ID to the deck
   * @param cardId - The card ID to add
   * @returns true if added successfully, false if deck is full
   */
  addCard(cardId: string): boolean {
    if (this.isFull) return false;
    this._cards.push(cardId);
    this.updatedAt = new Date();
    return true;
  }

  /**
   * Removes a card ID from the deck
   * @param cardId - The card ID to remove
   * @returns true if removed, false if not found
   */
  removeCard(cardId: string): boolean {
    const index = this._cards.indexOf(cardId);
    if (index === -1) return false;
    this._cards.splice(index, 1);
    this.updatedAt = new Date();
    return true;
  }

  /**
   * Clears all cards from the deck
   */
  clear(): void {
    this._cards = [];
    this.updatedAt = new Date();
  }

  /**
   * Serializes the PlayerDeck to a plain object for JSON storage
   */
  toJSON(): PlayerDeckData {
    return {
      id: this.id,
      name: this.name,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      cards: [...this._cards],
    };
  }

  /**
   * Creates a PlayerDeck from serialized data
   */
  static fromJSON(data: PlayerDeckData): PlayerDeck {
    const deck = new PlayerDeck(data.name, data.id);
    (deck as { createdAt: Date }).createdAt = new Date(data.createdAt);
    deck.updatedAt = new Date(data.updatedAt);
    for (const cardId of data.cards) {
      deck._cards.push(cardId); // Direct push to avoid updating updatedAt
    }
    return deck;
  }

  /**
   * Custom inspect for Bun/Node console.log - hides methods and getters
   */
  [Symbol.for("nodejs.util.inspect.custom")](): object {
    return {
      id: this.id,
      name: this.name,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      size: this.size,
      cards: this._cards,
    };
  }
}

/**
 * Serializable PlayerDeck data structure
 */
interface PlayerDeckData {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  cards: string[];
}

export { PlayerDeck };
export type { PlayerDeckData };
