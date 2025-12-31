import React, { useState, useEffect } from "react";
import { playersApi, cardsApi, playerCardsApi, type PlayerDetail, type Card } from "../api";
import { navigate } from "../App";

interface Props {
  playerId: string;
}

/**
 * Debug page to obtain cards for a player
 */
export function ObtainCard({ playerId }: Props) {
  const [player, setPlayer] = useState<PlayerDetail | null>(null);
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "digimon" | "option">("all");
  const [quantity, setQuantity] = useState(1);
  const [obtaining, setObtaining] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    loadData();
  }, [playerId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [playerData, cardsData] = await Promise.all([
        playersApi.getById(playerId),
        cardsApi.getAll(),
      ]);
      setPlayer(playerData);
      setAllCards(cardsData.cards);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const obtainCard = async (cardId: string) => {
    try {
      setObtaining(cardId);
      setMessage(null);
      await playerCardsApi.obtain(playerId, cardId, quantity);

      // Refresh player data
      const playerData = await playersApi.getById(playerId);
      setPlayer(playerData);

      const card = allCards.find((c) => c.number === cardId);
      setMessage({
        type: "success",
        text: `Obtained ${quantity}x ${card?.name || cardId}!`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to obtain card",
      });
    } finally {
      setObtaining(null);
    }
  };

  const obtainAll = async () => {
    if (!confirm("Obtain all cards? This will add all cards to the player's inventory.")) {
      return;
    }

    try {
      setMessage(null);
      let count = 0;
      for (const card of allCards) {
        await playerCardsApi.obtain(playerId, card.number, quantity);
        count++;
      }

      // Refresh player data
      const playerData = await playersApi.getById(playerId);
      setPlayer(playerData);

      setMessage({
        type: "success",
        text: `Obtained ${count} cards!`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to obtain cards",
      });
    }
  };

  const getOwnedCount = (cardId: string): number => {
    const playerCard = player?.cards.find((c) => c.cardId === cardId);
    return playerCard?.numOwned || 0;
  };

  const getFilteredCards = () => {
    let cards = allCards;

    if (filter !== "all") {
      cards = cards.filter((c) => c.type === filter);
    }

    if (search) {
      const searchLower = search.toLowerCase();
      cards = cards.filter(
        (c) =>
          c.name.toLowerCase().includes(searchLower) ||
          c.number.includes(search)
      );
    }

    return cards;
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  const filteredCards = getFilteredCards();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">[Debug] Obtain Card</h2>
          <p className="text-muted-foreground">{player?.name}</p>
        </div>
        <button
          onClick={() => navigate(`/players/${playerId}`)}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Player
        </button>
      </div>

      {/* Warning Banner */}
      <div className="mb-6 p-4 bg-rare/20 border border-rare rounded-lg">
        <div className="font-semibold text-rare">Debug Mode</div>
        <div className="text-sm text-rare/80">
          This page is for testing purposes. Cards obtained here bypass normal game mechanics.
        </div>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`mb-4 p-4 rounded-lg ${
            message.type === "success"
              ? "bg-nature/20 text-nature"
              : "bg-destructive/20 text-destructive"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap gap-4 mb-6">
        <input
          type="text"
          placeholder="Search by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-48 px-4 py-2 bg-card border border-border rounded-lg text-foreground"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as "all" | "digimon" | "option")}
          className="px-4 py-2 bg-card border border-border rounded-lg text-foreground"
        >
          <option value="all">All Types</option>
          <option value="digimon">Digimon</option>
          <option value="option">Option</option>
        </select>
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground">Qty:</label>
          <input
            type="number"
            min="1"
            max="99"
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, Math.min(99, parseInt(e.target.value) || 1)))}
            className="w-16 px-2 py-2 bg-card border border-border rounded-lg text-foreground text-center"
          />
        </div>
        <button
          onClick={obtainAll}
          className="bg-rare hover:bg-rare/80 text-white px-4 py-2 rounded-lg"
        >
          Obtain All Cards
        </button>
      </div>

      {/* Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredCards.map((card) => {
          const owned = getOwnedCount(card.number);
          const isObtaining = obtaining === card.number;

          return (
            <div
              key={card.number}
              className="bg-card border border-border rounded-lg p-4 flex items-center justify-between"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-sm">#{card.number}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-xs ${
                      card.type === "digimon"
                        ? "bg-primary/20 text-primary"
                        : "bg-rare/20 text-rare"
                    }`}
                  >
                    {card.type}
                  </span>
                </div>
                <div className="font-medium">{card.name}</div>
                <div className="text-xs text-muted-foreground">
                  {card.specialty || card.level || "-"} | Owned: {owned}
                </div>
              </div>
              <button
                onClick={() => obtainCard(card.number)}
                disabled={isObtaining}
                className="bg-primary hover:bg-primary/80 disabled:bg-primary/50 text-white px-4 py-2 rounded-lg text-sm"
              >
                {isObtaining ? "..." : `+${quantity}`}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-4 text-muted-foreground text-sm">
        Showing {filteredCards.length} of {allCards.length} cards
      </div>
    </div>
  );
}
