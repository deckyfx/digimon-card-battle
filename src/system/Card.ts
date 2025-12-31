/**
 * Card types available in the game
 */
type CardType = "digimon" | "option";

/**
 * Digimon level classifications
 */
type DigimonLevel = "R" | "C" | "U" | "A" | "";

/**
 * Specialty types for Digimon
 */
type Specialty = "Fire" | "Ice" | "Nature" | "Darkness" | "Rare" | "";

/**
 * Represents a card from the Digimon Card Battle game.
 * Parses a single CSV line and exposes all fields as readonly properties.
 */
class Card {
  readonly type: CardType;
  readonly name: string;
  readonly number: string;
  readonly level: DigimonLevel;
  readonly specialty: Specialty;
  readonly hp: number;
  readonly dpr: number;
  readonly dpb: number;
  readonly cAttack: string;
  readonly cPow: number;
  readonly tAttack: string;
  readonly tPow: number;
  readonly xAttack: string;
  readonly xPow: number;
  readonly xEffect: string;
  readonly xEffectSpeed: number;
  readonly xEffectIsJamming: boolean;
  readonly xEffectChangesAttack: boolean;
  readonly support: string;
  readonly supportSpeed: number;
  readonly supportEffectIsJamming: boolean;
  readonly supportEffectChangesAttack: boolean;
  readonly isPartner: boolean;
  readonly imgSrc: string;

  /**
   * Creates a Card instance from a CSV line
   * @param csvLine - A single line from cards.csv (excluding header)
   */
  constructor(csvLine: string) {
    const fields = this.parseCSVLine(csvLine);

    this.type = (fields[0] ?? "digimon") as CardType;
    this.name = fields[1] ?? "";
    this.number = fields[2] ?? "";
    this.level = (fields[3] ?? "") as DigimonLevel;
    this.specialty = (fields[4] ?? "") as Specialty;
    this.hp = this.parseNumber(fields[5] ?? "");
    this.dpr = this.parseNumber(fields[6] ?? "");
    this.dpb = this.parseNumber(fields[7] ?? "");
    this.cAttack = fields[8] ?? "";
    this.cPow = this.parseNumber(fields[9] ?? "");
    this.tAttack = fields[10] ?? "";
    this.tPow = this.parseNumber(fields[11] ?? "");
    this.xAttack = fields[12] ?? "";
    this.xPow = this.parseNumber(fields[13] ?? "");
    this.xEffect = fields[14] ?? "";
    this.xEffectSpeed = this.parseNumber(fields[15] ?? "");
    this.support = fields[16] ?? "";
    this.supportSpeed = this.parseNumber(fields[17] ?? "");
    this.isPartner = fields[18] === "true";
    this.imgSrc = fields[19] ?? "";
  }

  /**
   * Parses a CSV line handling quoted fields with commas
   */
  private parseCSVLine(line: string): string[] {
    const fields: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // Escaped quote
          current += '"';
          i++;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        fields.push(current);
        current = "";
      } else {
        current += char;
      }
    }

    // Push the last field
    fields.push(current);

    return fields;
  }

  /**
   * Safely parses a string to number, returns 0 for empty/invalid values
   */
  private parseNumber(value: string): number {
    if (!value || value === "") return 0;
    const num = parseInt(value, 10);
    return isNaN(num) ? 0 : num;
  }

  /**
   * Checks if this card is a Digimon card
   */
  get isDigimon(): boolean {
    return this.type === "digimon";
  }

  /**
   * Checks if this card is an Option card
   */
  get isOption(): boolean {
    return this.type === "option";
  }

  /**
   * Custom inspect for Bun/Node console.log - hides methods and getters
   */
  [Symbol.for("nodejs.util.inspect.custom")](): object {
    return {
      type: this.type,
      name: this.name,
      number: this.number,
      level: this.level,
      specialty: this.specialty,
      hp: this.hp,
      dpr: this.dpr,
      dpb: this.dpb,
      cAttack: this.cAttack,
      cPow: this.cPow,
      tAttack: this.tAttack,
      tPow: this.tPow,
      xAttack: this.xAttack,
      xPow: this.xPow,
      xEffect: this.xEffect,
      xEffectSpeed: this.xEffectSpeed,
      support: this.support,
      supportSpeed: this.supportSpeed,
      isPartner: this.isPartner,
      imgSrc: this.imgSrc,
    };
  }
}

export { Card };
export type { CardType, DigimonLevel, Specialty };
