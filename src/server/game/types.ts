import type { MasterCard } from "@db/schema";

/**
 * InBattleCard extends MasterCard with a unique identifier
 *
 * Since decks can contain multiple copies of the same card (up to 4),
 * we need a uniqueId to track each individual card instance during battle.
 *
 * uniqueId format: `${cardNumber}_${playerKey}_${index}`
 * Example: "001_p1_0", "001_p1_1", "042_p2_3"
 *
 * This allows us to:
 * - Track which specific card is in hand, deck, active, dp, or trash
 * - Handle duplicate cards in the same zone correctly
 * - Reference specific cards in WebSocket messages
 */
export interface InBattleCard extends MasterCard {
  uniqueId: string;
}

/**
 * Helper function to create an InBattleCard from MasterCard
 *
 * @param card - Base MasterCard data
 * @param playerKey - Player identifier (p1 or p2)
 * @param index - Card index in deck/collection
 * @returns InBattleCard with uniqueId assigned
 */
export function createInBattleCard(
  card: MasterCard,
  playerKey: string,
  index: number
): InBattleCard {
  return {
    ...card,
    uniqueId: `${card.number}_${playerKey}_${index}`,
  };
}

/**
 * Helper function to convert deck to InBattleCards
 *
 * @param deck - Array of MasterCard
 * @param playerKey - Player identifier (p1 or p2)
 * @returns Array of InBattleCard with uniqueId assigned
 */
export function createInBattleDeck(
  deck: MasterCard[],
  playerKey: string
): InBattleCard[] {
  return deck.map((card, index) => createInBattleCard(card, playerKey, index));
}
