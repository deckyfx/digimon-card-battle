/**
 * InBattleCard Data Loader for WebGL Client
 *
 * Loads all master card data from the server on initialization using EdenTreaty
 * Provides O(1) lookup for card data by card ID
 * InBattleCard type is derived from Drizzle database schema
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
 * }
 * ```
 */

import { Eden } from "@react-app/lib/api";
import { tryEdenApi } from "@utils/tryEdenApi";
import { InBattleCard, type InBattleCardType } from "@game/InBattleCard";
import { type CardType as CardTypeType } from "@src/types";

/**
 * InBattleCard Data Manager
 * Singleton class that manages card data loading and lookup
 */
export class CardDataLoader {
  private cards: Map<string, InBattleCardType> = new Map();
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
   * Loads ALL cards by batch loading with pagination (100 cards per page)
   */
  private async fetchCards(): Promise<void> {
    try {
      const CARDS_PER_PAGE = 100;
      let currentPage = 1;
      let totalLoaded = 0;

      this.cards.clear();

      // Batch load cards until we get a page with fewer than 100 cards
      while (true) {
        const [response, error] = await tryEdenApi(() =>
          Eden.api["master-cards"].get({
            query: {
              page: currentPage,
              limit: CARDS_PER_PAGE,
            },
          }),
        );

        if (error) {
          throw new Error(
            `Failed to load cards (page ${currentPage}): ${error.message}`,
          );
        }

        const masterCards = response.data;

        // Store cards in Map for O(1) lookup with computed properties
        for (const masterCard of masterCards) {
          // Create InBattleCard instance with empty uniqueId (assigned during battle)
          const card = new InBattleCard(masterCard, "");
          this.cards.set(card.number, card);
        }

        totalLoaded += masterCards.length;

        // If we received fewer than CARDS_PER_PAGE, we've reached the last page
        if (masterCards.length < CARDS_PER_PAGE) {
          break;
        }

        currentPage++;
      }

      this.loaded = true;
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
   * @param cardId - InBattleCard number as string (e.g., "001", "042")
   * @returns InBattleCard data or undefined
   */
  getCard(cardId: string): InBattleCardType | undefined {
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
   * @returns Array of InBattleCard data (only found cards)
   */
  getCards(cardIds: string[]): InBattleCard[] {
    return cardIds
      .map((id) => this.getCard(id))
      .filter((card): card is InBattleCard => card !== undefined);
  }

  /**
   * Get all cards (useful for filtering/searching)
   * Returns empty array if not loaded
   */
  getAllCards(): InBattleCard[] {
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
  filterCards(predicate: (card: InBattleCard) => boolean): InBattleCard[] {
    if (!this.loaded) {
      return [];
    }
    return this.getAllCards().filter(predicate);
  }

  /**
   * Get cards by specialty
   */
  getCardsBySpecialty(specialty: string): InBattleCard[] {
    return this.filterCards((card) => card.specialty === specialty);
  }

  /**
   * Get cards by type
   */
  getCardsByType(type: CardTypeType): InBattleCard[] {
    return this.filterCards((card) => card.type === type);
  }

  /**
   * Get cards by level
   */
  getCardsByLevel(level: string): InBattleCard[] {
    return this.filterCards((card) => card.level === level);
  }

  /**
   * Search cards by name (case-insensitive)
   */
  searchByName(searchTerm: string): InBattleCard[] {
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
export const cardData = new CardDataLoader();
