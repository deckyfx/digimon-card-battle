import { CardPosition, type CardPosition as CardPositionType, isInHand, isInActive, isInDP } from "@src/server/game/types";
import type { ClientCard } from "./Card";

/**
 * BattleBoardPlayerCards - Single player's card collection
 * Manages cards for one player (me or opponent) with derived counts and helper methods
 */
export class BattleBoardPlayerCards {
  public cards: ClientCard[] = [];

  get deckCount(): number {
    return this.cards.filter((c) => c.position === CardPosition.Deck).length;
  }

  get trashCount(): number {
    return this.cards.filter((c) => c.position === CardPosition.Trash).length;
  }

  get dpCount(): number {
    return this.cards.filter((c) => isInDP(c.position)).length;
  }

  get handCount(): number {
    return this.cards.filter((c) => isInHand(c.position)).length;
  }

  getDeckCards(): ClientCard[] {
    return this.cards.filter((c) => c.position === CardPosition.Deck);
  }

  getHandCards(): ClientCard[] {
    return this.cards.filter((c) => isInHand(c.position));
  }

  getCard(position: CardPosition): ClientCard | undefined {
    return this.cards.find((c) => c.position === position);
  }

  getDPCards(): ClientCard[] {
    return this.cards.filter((c) => isInDP(c.position));
  }

  getActiveCards(): ClientCard[] {
    return this.cards.filter((c) => isInActive(c.position));
  }

  getSupportCard(): ClientCard | undefined {
    return this.cards.find((c) => c.position === CardPosition.Support);
  }

  getTrashCards(): ClientCard[] {
    return this.cards.filter((c) => c.position === CardPosition.Trash);
  }

  getDPTotal(): number {
    return this.getDPCards().reduce((sum, card) => sum + card.dpb, 0);
  }

  getDPCardsSorted(): ClientCard[] {
    return this.getDPCards().sort((a, b) => {
      const aSlot = parseInt(a.position.split("-")[1] || "0");
      const bSlot = parseInt(b.position.split("-")[1] || "0");
      return bSlot - aSlot; // Descending order
    });
  }

  getCardByUniqueId(uniqueId: string): ClientCard | undefined {
    return this.cards.find((c) => c.uniqueId === uniqueId);
  }

  clear(): void {
    this.cards = [];
  }
}
