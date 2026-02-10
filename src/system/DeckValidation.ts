/**
 * Deck validation and statistics system
 * Handles all deck rules and constraints
 */

import { ALL_ARMOR_CARD_IDS } from "./PartnerConfig";
import {
  CardType,
  type CardType as CardTypeType,
  CardSpecialty,
  type CardSpecialty as CardSpecialtyType,
  CardLevel,
  type CardLevel as CardLevelType,
} from "@src/types";

/** Deck size constraints */
export const DECK_MIN_SIZE = 15;
export const DECK_MAX_SIZE = 30;
export const MAX_COPIES_PER_CARD = 4;

/** Card data needed for deck validation */
export interface DeckCardInfo {
  number: string;
  type: CardTypeType;
  specialty: CardSpecialtyType;
  level: CardLevelType;
}

/** Player's owned card info */
export interface OwnedCardInfo {
  cardId: string;
  numOwned: number;
}

/** Deck statistics computed from cards */
export interface DeckStatistics {
  totalCards: number;
  digimonCount: number;
  optionCount: number;
  // Specialty (color) counts
  fireCount: number;
  iceCount: number;
  natureCount: number;
  darknessCount: number;
  rareCount: number;
  // Level (rarity) counts
  rCount: number;
  cCount: number;
  uCount: number;
  // Validity
  isValid: boolean;
  isComplete: boolean; // meets minimum size
}

/** Validation error types */
export type DeckValidationErrorType =
  | "DECK_FULL"
  | "MAX_COPIES_EXCEEDED"
  | "NOT_OWNED"
  | "INSUFFICIENT_OWNED"
  | "ARMOR_CARD_PROHIBITED"
  | "CARD_NOT_FOUND";

/** Validation error with details */
export interface DeckValidationError {
  type: DeckValidationErrorType;
  message: string;
  cardId?: string;
  currentCount?: number;
  maxAllowed?: number;
  owned?: number;
}

/** Validation result for adding a card */
export interface AddCardValidationResult {
  valid: boolean;
  errors: DeckValidationError[];
}

/**
 * Check if a card ID is an armor card (prohibited in decks)
 */
export function isArmorCard(cardId: string): boolean {
  return ALL_ARMOR_CARD_IDS.includes(cardId);
}

/**
 * Count occurrences of a card in a deck
 */
export function countCardInDeck(deckCards: string[], cardId: string): number {
  return deckCards.filter((id) => id === cardId).length;
}

/**
 * Validate if a card can be added to a deck
 */
export function validateAddCard(
  cardId: string,
  currentDeckCards: string[],
  ownedCards: OwnedCardInfo[],
  allCards: Map<string, DeckCardInfo>
): AddCardValidationResult {
  const errors: DeckValidationError[] = [];

  // Check if card exists
  const cardInfo = allCards.get(cardId);
  if (!cardInfo) {
    errors.push({
      type: "CARD_NOT_FOUND",
      message: `Card ${cardId} not found`,
      cardId,
    });
    return { valid: false, errors };
  }

  // Check deck size limit
  if (currentDeckCards.length >= DECK_MAX_SIZE) {
    errors.push({
      type: "DECK_FULL",
      message: `Deck is full (${DECK_MAX_SIZE} cards maximum)`,
    });
    return { valid: false, errors };
  }

  // Check if armor card (prohibited)
  if (isArmorCard(cardId)) {
    errors.push({
      type: "ARMOR_CARD_PROHIBITED",
      message: "Armor cards cannot be added to decks directly. They are accessed through Partner Digimon.",
      cardId,
    });
    return { valid: false, errors };
  }

  // Check max copies per card
  const currentCount = countCardInDeck(currentDeckCards, cardId);
  if (currentCount >= MAX_COPIES_PER_CARD) {
    errors.push({
      type: "MAX_COPIES_EXCEEDED",
      message: `Maximum ${MAX_COPIES_PER_CARD} copies of the same card allowed`,
      cardId,
      currentCount,
      maxAllowed: MAX_COPIES_PER_CARD,
    });
    return { valid: false, errors };
  }

  // Check if player owns the card
  const ownedCard = ownedCards.find((c) => c.cardId === cardId);
  if (!ownedCard || ownedCard.numOwned === 0) {
    errors.push({
      type: "NOT_OWNED",
      message: `You don't own card ${cardId}`,
      cardId,
      owned: 0,
    });
    return { valid: false, errors };
  }

  // Check if player has enough copies (considering cards already in deck)
  const inDeckCount = currentCount + 1; // +1 for the card we're adding
  if (inDeckCount > ownedCard.numOwned) {
    errors.push({
      type: "INSUFFICIENT_OWNED",
      message: `You only own ${ownedCard.numOwned} copies of this card`,
      cardId,
      currentCount,
      owned: ownedCard.numOwned,
    });
    return { valid: false, errors };
  }

  return { valid: true, errors: [] };
}

/**
 * Validate an entire deck
 */
export function validateDeck(
  deckCards: string[],
  ownedCards: OwnedCardInfo[],
  allCards: Map<string, DeckCardInfo>
): AddCardValidationResult {
  const errors: DeckValidationError[] = [];

  // Count each card
  const cardCounts = new Map<string, number>();
  for (const cardId of deckCards) {
    cardCounts.set(cardId, (cardCounts.get(cardId) || 0) + 1);
  }

  // Check each unique card
  for (const [cardId, count] of cardCounts) {
    // Check if armor card
    if (isArmorCard(cardId)) {
      errors.push({
        type: "ARMOR_CARD_PROHIBITED",
        message: `Armor card ${cardId} cannot be in deck`,
        cardId,
      });
    }

    // Check max copies
    if (count > MAX_COPIES_PER_CARD) {
      errors.push({
        type: "MAX_COPIES_EXCEEDED",
        message: `Card ${cardId} has ${count} copies (max ${MAX_COPIES_PER_CARD})`,
        cardId,
        currentCount: count,
        maxAllowed: MAX_COPIES_PER_CARD,
      });
    }

    // Check ownership
    const ownedCard = ownedCards.find((c) => c.cardId === cardId);
    if (!ownedCard || ownedCard.numOwned === 0) {
      errors.push({
        type: "NOT_OWNED",
        message: `You don't own card ${cardId}`,
        cardId,
        owned: 0,
      });
    } else if (count > ownedCard.numOwned) {
      errors.push({
        type: "INSUFFICIENT_OWNED",
        message: `Card ${cardId}: using ${count} but only own ${ownedCard.numOwned}`,
        cardId,
        currentCount: count,
        owned: ownedCard.numOwned,
      });
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Compute deck statistics from card list
 */
export function computeDeckStatistics(
  deckCards: string[],
  allCards: Map<string, DeckCardInfo>
): DeckStatistics {
  const stats: DeckStatistics = {
    totalCards: deckCards.length,
    digimonCount: 0,
    optionCount: 0,
    fireCount: 0,
    iceCount: 0,
    natureCount: 0,
    darknessCount: 0,
    rareCount: 0,
    rCount: 0,
    cCount: 0,
    uCount: 0,
    isValid: deckCards.length >= DECK_MIN_SIZE && deckCards.length <= DECK_MAX_SIZE,
    isComplete: deckCards.length >= DECK_MIN_SIZE,
  };

  for (const cardId of deckCards) {
    const card = allCards.get(cardId);
    if (!card) continue;

    // Type counts
    if (card.type === CardType.Digimon) {
      stats.digimonCount++;
    } else if (card.type === CardType.Option) {
      stats.optionCount++;
    }

    // Specialty (color) counts
    switch (card.specialty) {
      case CardSpecialty.Fire:
        stats.fireCount++;
        break;
      case CardSpecialty.Ice:
        stats.iceCount++;
        break;
      case CardSpecialty.Nature:
        stats.natureCount++;
        break;
      case CardSpecialty.Darkness:
        stats.darknessCount++;
        break;
      case CardSpecialty.Rare:
        stats.rareCount++;
        break;
      case CardSpecialty.None:
        // No specialty to count
        break;
      default:
        throw new Error(`Invalid Card Specialty: ${card.specialty satisfies never}`);
    }

    // Level (rarity) counts
    switch (card.level) {
      case CardLevel.R:
        stats.rCount++;
        break;
      case CardLevel.C:
        stats.cCount++;
        break;
      case CardLevel.U:
        stats.uCount++;
        break;
      case CardLevel.A:
        // Armor level not counted in stats
        break;
      case CardLevel.None:
        // No level to count
        break;
      default:
        throw new Error(`Invalid Card Level: ${card.level satisfies never}`);
    }
  }

  return stats;
}

/**
 * Get available count for a card (owned - already in deck)
 */
export function getAvailableCount(
  cardId: string,
  currentDeckCards: string[],
  ownedCards: OwnedCardInfo[]
): number {
  const ownedCard = ownedCards.find((c) => c.cardId === cardId);
  if (!ownedCard) return 0;

  const inDeck = countCardInDeck(currentDeckCards, cardId);
  const available = ownedCard.numOwned - inDeck;

  // Also cap at MAX_COPIES_PER_CARD
  const maxMore = MAX_COPIES_PER_CARD - inDeck;

  return Math.min(available, maxMore);
}
