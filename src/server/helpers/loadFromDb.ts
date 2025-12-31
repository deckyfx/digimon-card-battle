import { db, players, playerCards, playerDecks, deckCards } from "../../db";
import { eq } from "drizzle-orm";
import { Player, type PlayerData } from "../../system/Player";
import { PlayerDeck, type PlayerDeckData } from "../../system/PlayerDeck";
import type { PlayerCardData } from "../../system/PlayerCard";

/**
 * Loads a Player instance from the database
 */
export async function loadPlayerFromDb(playerId: string): Promise<Player | null> {
  const playerRow = await db.query.players.findFirst({
    where: eq(players.id, playerId),
  });

  if (!playerRow) return null;

  // Load player cards
  const cards = await db
    .select()
    .from(playerCards)
    .where(eq(playerCards.playerId, playerId));

  // Load player decks with their cards
  const decks = await db.query.playerDecks.findMany({
    where: eq(playerDecks.playerId, playerId),
    with: {
      cards: {
        orderBy: (dc, { asc }) => asc(dc.position),
      },
    },
  });

  // Construct PlayerData
  const cardBag: PlayerCardData[] = cards.map((c) => ({
    cardId: c.cardId,
    numOwned: c.numOwned,
    winCount: c.winCount,
    loseCount: c.loseCount,
    acquiredDate: c.acquiredDate,
    highestHp: c.highestHp,
    highestC: c.highestC,
    highestT: c.highestT,
    highestX: c.highestX,
  }));

  // Map decks to 3-slot array
  const deckArray: (PlayerDeckData | null)[] = [null, null, null];
  decks.forEach((d, index) => {
    if (index < 3) {
      deckArray[index] = {
        id: d.id,
        name: d.name,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        cards: d.cards.map((c) => c.cardId),
      };
    }
  });

  const playerData: PlayerData = {
    id: playerRow.id,
    name: playerRow.name,
    createdAt: playerRow.createdAt,
    updatedAt: playerRow.updatedAt,
    winCount: playerRow.winCount,
    loseCount: playerRow.loseCount,
    cardBag,
    decks: deckArray,
  };

  return Player.fromJSON(playerData);
}

/**
 * Loads a PlayerDeck instance from the database
 */
export async function loadDeckFromDb(deckId: string): Promise<PlayerDeck | null> {
  const deckRow = await db.query.playerDecks.findFirst({
    where: eq(playerDecks.id, deckId),
    with: {
      cards: {
        orderBy: (dc, { asc }) => asc(dc.position),
      },
    },
  });

  if (!deckRow) return null;

  const deckData: PlayerDeckData = {
    id: deckRow.id,
    name: deckRow.name,
    createdAt: deckRow.createdAt,
    updatedAt: deckRow.updatedAt,
    cards: deckRow.cards.map((c) => c.cardId),
  };

  return PlayerDeck.fromJSON(deckData);
}
