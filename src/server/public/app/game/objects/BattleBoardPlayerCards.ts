import type { CardPosition } from "@src/server/game/types";
import type { ClientCard } from "./Card";

/**
 * BattleBoardPlayerCards - Single player's card collection
 * Manages cards for one player (me or opponent) with derived counts and helper methods
 */
export class BattleBoardPlayerCards {
  public cards: ClientCard[] = [];

  get deckCount(): number {
    return this.cards.filter((c) => c.position === "deck").length;
  }

  get trashCount(): number {
    return this.cards.filter((c) => c.position === "trash").length;
  }

  get dpCount(): number {
    return this.cards.filter((c) => c.position.startsWith("dp-")).length;
  }

  get handCount(): number {
    return this.cards.filter((c) => c.position.startsWith("hand-")).length;
  }

  getDeckCards(): ClientCard[] {
    return this.cards.filter((c) => c.position === "deck");
  }

  getHandCards(): ClientCard[] {
    return this.cards.filter((c) => c.position.startsWith("hand-"));
  }

  getCard(position: CardPosition): ClientCard | undefined {
    return this.cards.find((c) => c.position === position);
  }

  getDPCards(): ClientCard[] {
    return this.cards.filter((c) => c.position.startsWith("dp-"));
  }

  getActiveCards(): ClientCard[] {
    return this.cards.filter((c) => c.position.startsWith("active-"));
  }

  getSupportCard(): ClientCard | undefined {
    return this.cards.find((c) => c.position === "support");
  }

  getTrashCards(): ClientCard[] {
    return this.cards.filter((c) => c.position === "trash");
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
