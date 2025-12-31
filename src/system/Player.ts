import { PlayerCard, type PlayerCardData } from "./PlayerCard";
import { PlayerDeck, type PlayerDeckData } from "./PlayerDeck";
import { PlayerPartner, type PlayerPartnerData } from "./PlayerPartner";
import { masterCards } from "./MasterCards";

/**
 * Represents a player in the Digimon Card Battle game.
 * Manages card collection (bag), partner Digimon, and up to 3 editable decks.
 */
class Player {
  readonly id: string;
  name: string;
  readonly createdAt: Date;
  updatedAt: Date;
  winCount: number;
  loseCount: number;
  private _cardBag: Map<string, PlayerCard>;
  private _decks: (PlayerDeck | null)[];
  private _partners: (PlayerPartner | null)[];

  /** Maximum number of decks a player can have */
  static readonly MAX_DECKS = 3;

  /** Maximum number of partners a player can have */
  static readonly MAX_PARTNERS = 3;

  /**
   * Creates a Player instance
   * @param name - Player's display name
   * @param id - Unique identifier (default: auto-generated)
   */
  constructor(name: string, id?: string) {
    this.id = id ?? crypto.randomUUID();
    this.name = name;
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.winCount = 0;
    this.loseCount = 0;
    this._cardBag = new Map();
    this._decks = [null, null, null];
    this._partners = [null, null, null];
  }

  /**
   * Gets all cards in the player's collection
   */
  get cardBag(): PlayerCard[] {
    return Array.from(this._cardBag.values());
  }

  /**
   * Gets the total number of unique cards owned
   */
  get uniqueCardCount(): number {
    return this._cardBag.size;
  }

  /**
   * Gets the total number of cards owned (including duplicates)
   */
  get totalCardCount(): number {
    let total = 0;
    for (const card of this._cardBag.values()) {
      total += card.numOwned;
    }
    return total;
  }

  /**
   * Gets all decks (including empty slots as null)
   */
  get decks(): (PlayerDeck | null)[] {
    return [...this._decks];
  }

  /**
   * Gets only non-null decks
   */
  get activeDecks(): PlayerDeck[] {
    return this._decks.filter((deck): deck is PlayerDeck => deck !== null);
  }

  /**
   * Gets the total number of battles played
   */
  get totalBattles(): number {
    return this.winCount + this.loseCount;
  }

  /**
   * Calculates the win rate percentage
   * @returns Win rate as a percentage (0-100), or 0 if no battles
   */
  get winRate(): number {
    const total = this.totalBattles;
    if (total === 0) return 0;
    return (this.winCount / total) * 100;
  }

  /**
   * Records a battle win
   */
  recordWin(): void {
    this.winCount++;
    this.updatedAt = new Date();
  }

  /**
   * Records a battle loss
   */
  recordLoss(): void {
    this.loseCount++;
    this.updatedAt = new Date();
  }

  /**
   * Obtains a card, adding to collection or incrementing count if already owned.
   * Some cards also unlock related cards with 0 quantity (viewable but not usable).
   * @param cardId - The card ID to obtain
   * @returns The PlayerCard instance (new or updated)
   */
  obtainCard(cardId: string): PlayerCard {
    const existing = this._cardBag.get(cardId);
    if (existing) {
      existing.numOwned++;
      this.updatedAt = new Date();
      return existing;
    }
    const newCard = new PlayerCard(cardId);
    this._cardBag.set(cardId, newCard);

    // Unlock partner armors with 0 quantity
    const armorCards = masterCards.getPartnerArmors(cardId);
    for (const armorId of armorCards) {
      if (!this._cardBag.has(armorId)) {
        const unlockedCard = new PlayerCard(armorId, 0);
        this._cardBag.set(armorId, unlockedCard);
      }
    }

    this.updatedAt = new Date();
    return newCard;
  }

  /**
   * Gets a card from the player's collection
   * @param cardId - The card ID to find
   * @returns The PlayerCard if owned, undefined otherwise
   */
  getCard(cardId: string): PlayerCard | undefined {
    return this._cardBag.get(cardId);
  }

  /**
   * Checks if the player owns a specific card
   * @param cardId - The card ID to check
   */
  hasCard(cardId: string): boolean {
    return this._cardBag.has(cardId);
  }

  /**
   * Creates a new deck in an available slot
   * @param name - Name for the new deck
   * @param slotIndex - Specific slot (0-2), or auto-selects first empty slot
   * @returns The created deck, or null if no slots available
   */
  createDeck(name: string, slotIndex?: number): PlayerDeck | null {
    if (slotIndex !== undefined) {
      if (slotIndex < 0 || slotIndex >= Player.MAX_DECKS) return null;
      if (this._decks[slotIndex] !== null) return null;
      const deck = new PlayerDeck(name);
      this._decks[slotIndex] = deck;
      this.updatedAt = new Date();
      return deck;
    }

    // Auto-select first empty slot
    const emptyIndex = this._decks.findIndex((d) => d === null);
    if (emptyIndex === -1) return null;
    const deck = new PlayerDeck(name);
    this._decks[emptyIndex] = deck;
    this.updatedAt = new Date();
    return deck;
  }

  /**
   * Gets a deck by slot index
   * @param slotIndex - Deck slot (0-2)
   * @returns The deck or null if slot is empty/invalid
   */
  getDeck(slotIndex: number): PlayerDeck | null {
    if (slotIndex < 0 || slotIndex >= Player.MAX_DECKS) return null;
    return this._decks[slotIndex] || null;
  }

  /**
   * Deletes a deck from a slot
   * @param slotIndex - Deck slot (0-2)
   * @returns true if deleted, false if slot was empty/invalid
   */
  deleteDeck(slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex >= Player.MAX_DECKS) return false;
    if (this._decks[slotIndex] === null) return false;
    this._decks[slotIndex] = null;
    this.updatedAt = new Date();
    return true;
  }

  // ==================== Partner Methods ====================

  /**
   * Gets all partners (including empty slots as null)
   */
  get partners(): (PlayerPartner | null)[] {
    return [...this._partners];
  }

  /**
   * Gets only non-null partners
   */
  get activePartners(): PlayerPartner[] {
    return this._partners.filter((p): p is PlayerPartner => p !== null);
  }

  /**
   * Gets the number of registered partners
   */
  get partnerCount(): number {
    return this.activePartners.length;
  }

  /**
   * Registers a partner Digimon in an available slot
   * Also adds the partner card to the card bag if not owned
   * @param cardId - The partner card ID to register
   * @param slotIndex - Specific slot (0-2), or auto-selects first empty slot
   * @returns The created PlayerPartner, or null if failed
   */
  registerPartner(cardId: string, slotIndex?: number): PlayerPartner | null {
    // Validate card is a partner
    const card = masterCards.cardByNum(cardId);
    if (!card || !card.isPartner) {
      return null;
    }

    // Check if this partner is already registered
    if (this._partners.some((p) => p?.cardId === cardId)) {
      return null;
    }

    // Find slot
    let targetSlot: number;
    if (slotIndex !== undefined) {
      if (slotIndex < 0 || slotIndex >= Player.MAX_PARTNERS) return null;
      if (this._partners[slotIndex] !== null) return null;
      targetSlot = slotIndex;
    } else {
      const emptyIndex = this._partners.findIndex((p) => p === null);
      if (emptyIndex === -1) return null;
      targetSlot = emptyIndex;
    }

    // Create partner
    const partner = new PlayerPartner(cardId);
    this._partners[targetSlot] = partner;

    // Also add to card bag if not owned
    if (!this._cardBag.has(cardId)) {
      this.obtainCard(cardId);
    }

    this.updatedAt = new Date();
    return partner;
  }

  /**
   * Gets a partner by slot index
   * @param slotIndex - Partner slot (0-2)
   * @returns The partner or null if slot is empty/invalid
   */
  getPartner(slotIndex: number): PlayerPartner | null {
    if (slotIndex < 0 || slotIndex >= Player.MAX_PARTNERS) return null;
    return this._partners[slotIndex] || null;
  }

  /**
   * Gets a partner by card ID
   * @param cardId - The partner's card ID
   * @returns The partner or undefined if not found
   */
  getPartnerByCardId(cardId: string): PlayerPartner | undefined {
    return this._partners.find((p): p is PlayerPartner => p?.cardId === cardId);
  }

  /**
   * Checks if a card is one of the player's registered partners
   * @param cardId - The card ID to check
   */
  isRegisteredPartner(cardId: string): boolean {
    return this._partners.some((p) => p?.cardId === cardId);
  }

  /**
   * Removes a partner from a slot
   * Note: This does NOT remove the card from the card bag
   * @param slotIndex - Partner slot (0-2)
   * @returns true if removed, false if slot was empty/invalid
   */
  removePartner(slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex >= Player.MAX_PARTNERS) return false;
    if (this._partners[slotIndex] === null) return false;
    this._partners[slotIndex] = null;
    this.updatedAt = new Date();
    return true;
  }

  /**
   * Serializes the Player to a plain object for JSON storage
   */
  toJSON(): PlayerData {
    return {
      id: this.id,
      name: this.name,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString(),
      winCount: this.winCount,
      loseCount: this.loseCount,
      cardBag: this.cardBag.map((card) => card.toJSON()),
      decks: this._decks.map((deck) => deck?.toJSON() ?? null),
      partners: this._partners.map((partner) => partner?.toJSON() ?? null),
    };
  }

  /**
   * Creates a Player from serialized data
   */
  static fromJSON(data: PlayerData): Player {
    const player = new Player(data.name, data.id);
    (player as { createdAt: Date }).createdAt = new Date(data.createdAt);
    player.updatedAt = new Date(data.updatedAt);
    player.winCount = data.winCount ?? 0;
    player.loseCount = data.loseCount ?? 0;

    for (const cardData of data.cardBag) {
      const card = PlayerCard.fromJSON(cardData);
      player._cardBag.set(card.cardId, card);
    }

    for (let i = 0; i < data.decks.length; i++) {
      const deckData = data.decks[i];
      player._decks[i] = deckData ? PlayerDeck.fromJSON(deckData) : null;
    }

    // Load partners if present
    if (data.partners) {
      for (let i = 0; i < data.partners.length; i++) {
        const partnerData = data.partners[i];
        player._partners[i] = partnerData ? PlayerPartner.fromJSON(partnerData) : null;
      }
    }

    return player;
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
      winCount: this.winCount,
      loseCount: this.loseCount,
      uniqueCardCount: this.uniqueCardCount,
      totalCardCount: this.totalCardCount,
      partnerCount: this.partnerCount,
      partners: this._partners,
      decks: this._decks,
    };
  }
}

/**
 * Serializable Player data structure
 */
interface PlayerData {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cardBag: PlayerCardData[];
  decks: (PlayerDeckData | null)[];
  partners?: (PlayerPartnerData | null)[];
}

export { Player };
export type { PlayerData };
