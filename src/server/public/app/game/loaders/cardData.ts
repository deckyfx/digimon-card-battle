/**
 * Card Data Loader for WebGL Client
 *
 * Loads all master card data from the server on initialization using EdenTreaty
 * Provides O(1) lookup for card data by card ID
 * Card type is derived from Drizzle database schema
 *
 * Usage:
 * ```ts
 * import { cardData } from './loaders/cardData';
 *
 * // Initialize once at app startup
 * await cardData.load();
 *
 * // Get card data anywhere
 * const card = cardData.getCard("001");
 * if (card) {
 *   console.log(card.name, card.hp, card.specialty);
 * }
 * ```
 */

import { Eden } from "@react-app/lib/api";
import { tryEdenApi } from "@utils/tryEdenApi";
import type { masterCards } from "@src/db/schema";

/**
 * Card type derived from Drizzle schema
 * Extends database masterCards with computed properties
 */
type MasterCard = typeof masterCards.$inferSelect;

export interface Card extends MasterCard {
  readonly isDigimon: boolean;
  readonly isOption: boolean;
}

/**
 * Card Data Manager
 * Singleton class that manages card data loading and lookup
 */
class CardData {
  private cards: Map<string, Card> = new Map();
  private loaded: boolean = false;
  private loadPromise: Promise<void> | null = null;

  /**
   * Load all master cards from the server
   * This should be called once during app initialization
   * Subsequent calls return the same promise
   */
  async load(): Promise<void> {
    // If already loaded, return immediately
    if (this.loaded) {
      return;
    }

    // If currently loading, return the existing promise
    if (this.loadPromise) {
      return this.loadPromise;
    }

    // Start loading
    this.loadPromise = this.fetchCards();
    return this.loadPromise;
  }

  /**
   * Internal method to fetch cards from the API using EdenTreaty
   * Loads ALL cards by requesting with a large limit
   */
  private async fetchCards(): Promise<void> {
    try {
      // Fetch all cards (use large limit to get all at once)
      const [response, error] = await tryEdenApi(() =>
        Eden.api["master-cards"].get({
          query: {
            limit: 1000, // Get all cards in one request
          },
        })
      );

      if (error) {
        throw new Error(`Failed to load cards: ${error.message}`);
      }

      const masterCards = response.data;

      // Store cards in Map for O(1) lookup with computed properties
      this.cards.clear();
      for (const masterCard of masterCards) {
        // Add computed properties
        const card: Card = {
          ...masterCard,
          isDigimon: masterCard.type === "digimon",
          isOption: masterCard.type === "option",
        };
        this.cards.set(card.number, card);
      }

      this.loaded = true;
      console.log(`[CardData] Loaded ${this.cards.size} cards via EdenTreaty`);
    } catch (error) {
      console.error("[CardData] Failed to load cards:", error);
      this.loadPromise = null; // Allow retry
      throw error;
    }
  }

  /**
   * Get a card by its number (e.g., "001", "042")
   * Returns undefined if card not found or not loaded yet
   *
   * @param cardId - Card number as string (e.g., "001", "042")
   * @returns Card data or undefined
   */
  getCard(cardId: string): Card | undefined {
    if (!this.loaded) {
      console.warn("[CardData] Cards not loaded yet, call load() first");
      return undefined;
    }

    // Normalize card ID (pad to 3 digits if needed)
    const normalizedId = cardId.padStart(3, "0");
    return this.cards.get(normalizedId);
  }

  /**
   * Get multiple cards by their IDs
   * Skips any IDs that don't exist
   *
   * @param cardIds - Array of card numbers
   * @returns Array of Card data (only found cards)
   */
  getCards(cardIds: string[]): Card[] {
    return cardIds
      .map((id) => this.getCard(id))
      .filter((card): card is Card => card !== undefined);
  }

  /**
   * Get all cards (useful for filtering/searching)
   * Returns empty array if not loaded
   */
  getAllCards(): Card[] {
    if (!this.loaded) {
      console.warn("[CardData] Cards not loaded yet, call load() first");
      return [];
    }
    return Array.from(this.cards.values());
  }

  /**
   * Check if cards are loaded
   */
  isLoaded(): boolean {
    return this.loaded;
  }

  /**
   * Get the total number of loaded cards
   */
  get count(): number {
    return this.cards.size;
  }

  /**
   * Filter cards by criteria
   */
  filterCards(predicate: (card: Card) => boolean): Card[] {
    if (!this.loaded) {
      return [];
    }
    return this.getAllCards().filter(predicate);
  }

  /**
   * Get cards by specialty
   */
  getCardsBySpecialty(specialty: string): Card[] {
    return this.filterCards((card) => card.specialty === specialty);
  }

  /**
   * Get cards by type
   */
  getCardsByType(type: "digimon" | "option"): Card[] {
    return this.filterCards((card) => card.type === type);
  }

  /**
   * Get cards by level
   */
  getCardsByLevel(level: string): Card[] {
    return this.filterCards((card) => card.level === level);
  }

  /**
   * Search cards by name (case-insensitive)
   */
  searchByName(searchTerm: string): Card[] {
    const term = searchTerm.toLowerCase();
    return this.filterCards((card) => card.name.toLowerCase().includes(term));
  }

  /**
   * Reload cards from server (useful for hot-reload during development)
   */
  async reload(): Promise<void> {
    this.loaded = false;
    this.loadPromise = null;
    this.cards.clear();
    return this.load();
  }
}

/**
 * Singleton instance
 * Use this throughout the application
 */
export const cardData = new CardData();

