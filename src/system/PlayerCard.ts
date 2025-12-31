/**
 * Represents a player's ownership and stats for a specific card.
 * Tracks collection data, battle statistics, and highest recorded values.
 */
class PlayerCard {
  readonly cardId: string;
  numOwned: number;
  winCount: number;
  loseCount: number;
  readonly acquiredDate: Date;
  highestHp: number;
  highestC: number;
  highestT: number;
  highestX: number;

  /**
   * Creates a PlayerCard instance
   * @param cardId - The unique identifier of the card
   * @param numOwned - Number of copies owned (default: 1)
   * @param acquiredDate - Date the card was first acquired (default: now)
   */
  constructor(
    cardId: string,
    numOwned: number = 1,
    acquiredDate: Date = new Date()
  ) {
    this.cardId = cardId;
    this.numOwned = numOwned;
    this.winCount = 0;
    this.loseCount = 0;
    this.acquiredDate = acquiredDate;
    this.highestHp = 0;
    this.highestC = 0;
    this.highestT = 0;
    this.highestX = 0;
  }

  /**
   * Records a battle win
   */
  recordWin(): void {
    this.winCount++;
  }

  /**
   * Records a battle loss
   */
  recordLoss(): void {
    this.loseCount++;
  }

  /**
   * Calculates the win rate percentage
   * @returns Win rate as a percentage (0-100), or 0 if no battles
   */
  get winRate(): number {
    const total = this.winCount + this.loseCount;
    if (total === 0) return 0;
    return (this.winCount / total) * 100;
  }

  /**
   * Gets the total number of battles
   */
  get totalBattles(): number {
    return this.winCount + this.loseCount;
  }

  /**
   * Updates highest stats if new values are greater
   * @param hp - HP value from battle
   * @param c - Circle attack power from battle
   * @param t - Triangle attack power from battle
   * @param x - Cross attack power from battle
   */
  updateHighestStats(hp: number, c: number, t: number, x: number): void {
    if (hp > this.highestHp) this.highestHp = hp;
    if (c > this.highestC) this.highestC = c;
    if (t > this.highestT) this.highestT = t;
    if (x > this.highestX) this.highestX = x;
  }

  /**
   * Serializes the PlayerCard to a plain object for JSON storage
   */
  toJSON(): PlayerCardData {
    return {
      cardId: this.cardId,
      numOwned: this.numOwned,
      winCount: this.winCount,
      loseCount: this.loseCount,
      acquiredDate: this.acquiredDate.toISOString(),
      highestHp: this.highestHp,
      highestC: this.highestC,
      highestT: this.highestT,
      highestX: this.highestX,
    };
  }

  /**
   * Creates a PlayerCard from serialized data
   */
  static fromJSON(data: PlayerCardData): PlayerCard {
    const card = new PlayerCard(data.cardId, data.numOwned, new Date(data.acquiredDate));
    card.winCount = data.winCount;
    card.loseCount = data.loseCount;
    card.highestHp = data.highestHp;
    card.highestC = data.highestC;
    card.highestT = data.highestT;
    card.highestX = data.highestX;
    return card;
  }

  /**
   * Custom inspect for Bun/Node console.log - hides methods and getters
   */
  [Symbol.for("nodejs.util.inspect.custom")](): object {
    return {
      cardId: this.cardId,
      numOwned: this.numOwned,
      winCount: this.winCount,
      loseCount: this.loseCount,
      acquiredDate: this.acquiredDate,
      highestHp: this.highestHp,
      highestC: this.highestC,
      highestT: this.highestT,
      highestX: this.highestX,
    };
  }
}

/**
 * Serializable PlayerCard data structure
 */
interface PlayerCardData {
  cardId: string;
  numOwned: number;
  winCount: number;
  loseCount: number;
  acquiredDate: string;
  highestHp: number;
  highestC: number;
  highestT: number;
  highestX: number;
}

export { PlayerCard };
export type { PlayerCardData };
