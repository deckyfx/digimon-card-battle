import React, { useState, useEffect } from "react";
import { playersApi, cardsApi, type PlayerDetail, type PlayerCard, type Card } from "../api";
import { navigate } from "../App";
import { CardFrame } from "../components/CardFrame";

interface Props {
  playerId: string;
}

/**
 * Card Inventory page - Display owned cards and statistics
 */
export function CardInventory({ playerId }: Props) {
  const [player, setPlayer] = useState<PlayerDetail | null>(null);
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "digimon" | "option">("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"id" | "name" | "wins" | "owned">("id");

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

  const getCard = (cardId: string): Card | undefined => {
    return allCards.find((c) => c.number === cardId);
  };

  const getInventoryWithCards = (): Array<{ playerCard: PlayerCard; card: Card }> => {
    if (!player) return [];
    return player.cards
      .map((pc) => {
        const card = getCard(pc.cardId);
        if (!card) return null;
        return { playerCard: pc, card };
      })
      .filter((item): item is { playerCard: PlayerCard; card: Card } => item !== null);
  };

  const getFilteredInventory = () => {
    let items = getInventoryWithCards();

    // Filter by type
    if (filter !== "all") {
      items = items.filter((item) => item.card.type === filter);
    }

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(
        (item) =>
          item.card.name.toLowerCase().includes(searchLower) ||
          item.card.number.includes(search)
      );
    }

    // Sort
    items.sort((a, b) => {
      switch (sortBy) {
        case "id":
          return a.card.number.localeCompare(b.card.number);
        case "name":
          return a.card.name.localeCompare(b.card.name);
        case "wins":
          return b.playerCard.winCount - a.playerCard.winCount;
        case "owned":
          return b.playerCard.numOwned - a.playerCard.numOwned;
        default:
          return 0;
      }
    });

    return items;
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  const inventory = getFilteredInventory();
  const totalCards = player?.cards.reduce((sum, c) => sum + c.numOwned, 0) || 0;
  const uniqueCards = player?.cards.length || 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Card Inventory</h2>
          <p className="text-muted-foreground">
            {player?.name} | {uniqueCards} unique cards | {totalCards} total
          </p>
        </div>
        <button
          onClick={() => navigate(`/players/${playerId}`)}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Player
        </button>
      </div>

      {/* Filters */}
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
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "id" | "name" | "wins" | "owned")}
          className="px-4 py-2 bg-card border border-border rounded-lg text-foreground"
        >
          <option value="id">Sort by ID</option>
          <option value="name">Sort by Name</option>
          <option value="wins">Sort by Wins</option>
          <option value="owned">Sort by Quantity</option>
        </select>
      </div>

      {/* Inventory List */}
      {inventory.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No cards found. Use the Obtain Card feature to add some!
        </div>
      ) : (
        <div className="space-y-2">
          {/* Header */}
          <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-muted rounded-lg font-semibold text-sm items-center">
            <span className="col-span-1"></span>
            <span className="col-span-1">#</span>
            <span className="col-span-2">Name</span>
            <span className="col-span-1">Type</span>
            <span className="col-span-1">Qty</span>
            <span className="col-span-2">W/L</span>
            <span className="col-span-4">Best Stats</span>
          </div>

          {inventory.map(({ playerCard, card }) => {
            const winRate =
              playerCard.winCount + playerCard.loseCount > 0
                ? ((playerCard.winCount / (playerCard.winCount + playerCard.loseCount)) * 100).toFixed(0)
                : "-";
            const isUnlocked = playerCard.numOwned === 0;

            return (
              <div
                key={card.number}
                className={`grid grid-cols-12 gap-2 px-4 py-2 bg-card border rounded-lg items-center ${
                  isUnlocked
                    ? "border-dashed border-muted-foreground/50 opacity-60"
                    : "border-border hover:border-primary"
                }`}
              >
                <span className="col-span-1">
                  <CardFrame card={card} size="sm" />
                </span>
                <span className="col-span-1 text-muted-foreground">{card.number}</span>
                <span className="col-span-2">
                  <div className="font-medium">{card.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {card.specialty || card.level || "-"}
                  </div>
                </span>
                <span className="col-span-1">
                  <span
                    className={`px-2 py-0.5 rounded text-xs ${
                      card.type === "digimon"
                        ? "bg-primary/20 text-primary"
                        : "bg-rare/20 text-rare"
                    }`}
                  >
                    {card.type}
                  </span>
                </span>
                <span className="col-span-1 font-medium">
                  {isUnlocked ? (
                    <span className="text-xs text-muted-foreground italic">Unlocked</span>
                  ) : (
                    `x${playerCard.numOwned}`
                  )}
                </span>
                <span className="col-span-2">
                  <span className="text-nature">{playerCard.winCount}W</span>
                  {" / "}
                  <span className="text-fire">{playerCard.loseCount}L</span>
                  <span className="text-muted-foreground text-xs ml-1">({winRate}%)</span>
                </span>
                <span className="col-span-4 text-sm">
                  {card.type === "digimon" ? (
                    <div className="flex gap-2 text-xs">
                      <span>
                        HP: <span className="text-primary">{playerCard.highestHp || card.hp}</span>
                      </span>
                      <span>
                        C: <span className="text-primary">{playerCard.highestC || card.cPow}</span>
                      </span>
                      <span>
                        T: <span className="text-primary">{playerCard.highestT || card.tPow}</span>
                      </span>
                      <span>
                        X: <span className="text-primary">{playerCard.highestX || card.xPow}</span>
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">-</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 text-muted-foreground text-sm">
        Showing {inventory.length} cards
      </div>
    </div>
  );
}
