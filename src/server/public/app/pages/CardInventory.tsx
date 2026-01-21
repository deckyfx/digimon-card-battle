import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import { CardImage } from "../components/CardImage";
import type { PlayerCardWithDetails } from "@dbstore/PlayerCardStore";
import { tryError } from "@utils/tryError";

/**
 * Card Inventory page
 * Display player's owned cards with filtering, sorting, and deck usage information
 */
function CardInventory() {
  const navigate = useNavigate();
  const player = usePlayer();
  const [cards, setCards] = useState<PlayerCardWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filter, setFilter] = useState<"all" | "digimon" | "option">("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"id" | "name" | "wins" | "owned">("id");

  useEffect(() => {
    if (player) {
      loadCards();
    }
  }, [player]);

  const loadCards = async () => {
    if (!player) return;

    setLoading(true);
    const [response, err] = await tryError(() =>
      Eden.api["player-cards"]({ playerId: player.id }).get(),
    );
    setLoading(false);

    if (err || response?.error) {
      setError(
        err instanceof Error
          ? err.message
          : response?.error
            ? String(response.error.value)
            : "Failed to load cards",
      );
      return;
    }

    if (response?.data?.success && response?.data.data) {
      setCards(response.data.data);
    } else {
      setError(response?.data?.message || "Failed to load cards");
    }
  };

  const getFilteredCards = () => {
    // Filter out any invalid cards first
    let filtered = cards.filter((item) => item.card);

    // Filter by type
    if (filter !== "all") {
      filtered = filtered.filter((item) => item.card.type === filter);
    }

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.card.name.toLowerCase().includes(searchLower) ||
          item.card.number.includes(search)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "id":
          return a.card.number.localeCompare(b.card.number);
        case "name":
          return a.card.name.localeCompare(b.card.name);
        case "wins":
          return b.winCount - a.winCount;
        case "owned":
          return b.numOwned - a.numOwned;
        default:
          return 0;
      }
    });

    return filtered;
  };

  if (!player) {
    return null;
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <i className="fa-solid fa-spinner fa-spin text-4xl mb-4"></i>
          <p>Loading card inventory...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-base-100 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="alert alert-error">
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{error}</span>
          </div>
          <button onClick={() => navigate(-1)} className="btn btn-ghost mt-4">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const filteredCards = getFilteredCards();
  const totalCards = cards.reduce((sum, c) => sum + c.numOwned, 0);
  const uniqueCards = cards.length;
  const cardsInDecks = cards.reduce((sum, c) => sum + c.inDeckCount, 0);

  return (
    <main className="min-h-screen bg-base-100 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">
              <i className="fa-solid fa-cards mr-2"></i>
              Card Inventory
            </h1>
            <p className="text-lg opacity-70">
              {player.displayName} | {uniqueCards} unique cards | {totalCards} total
              {cardsInDecks > 0 && ` | ${cardsInDecks} in decks`}
            </p>
          </div>
          <Link to="/" className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Home
          </Link>
        </div>

        {/* Filters */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <div className="flex flex-wrap gap-4">
              <div className="form-control flex-1 min-w-[200px]">
                <label className="label">
                  <span className="label-text">
                    <i className="fa-solid fa-magnifying-glass mr-1"></i>
                    Search
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="Search by name or number..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="input input-bordered"
                />
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text">
                    <i className="fa-solid fa-filter mr-1"></i>
                    Type
                  </span>
                </label>
                <select
                  value={filter}
                  onChange={(e) =>
                    setFilter(e.target.value as "all" | "digimon" | "option")
                  }
                  className="select select-bordered"
                >
                  <option value="all">All Types</option>
                  <option value="digimon">Digimon</option>
                  <option value="option">Option</option>
                </select>
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text">
                    <i className="fa-solid fa-sort mr-1"></i>
                    Sort By
                  </span>
                </label>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as "id" | "name" | "wins" | "owned"
                    )
                  }
                  className="select select-bordered"
                >
                  <option value="id">Card ID</option>
                  <option value="name">Card Name</option>
                  <option value="wins">Win Count</option>
                  <option value="owned">Quantity</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Card List */}
        {filteredCards.length === 0 ? (
          <div className="card bg-base-200 shadow-xl">
            <div className="card-body text-center">
              <i className="fa-solid fa-inbox text-6xl opacity-20 mb-4"></i>
              <p className="text-xl opacity-70">
                {search || filter !== "all"
                  ? "No cards match your filters"
                  : "No cards in inventory"}
              </p>
              {!search && filter === "all" && (
                <p className="opacity-50">
                  Cards will appear here when you obtain them
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Header Row */}
            <div className="grid grid-cols-12 gap-3 px-4 py-2 bg-base-300 rounded-lg font-semibold text-sm">
              <span className="col-span-1"></span>
              <span className="col-span-1">#</span>
              <span className="col-span-2">Name</span>
              <span className="col-span-1">Type</span>
              <span className="col-span-1">Owned</span>
              <span className="col-span-1">In Decks</span>
              <span className="col-span-2">W/L</span>
              <span className="col-span-3">Best Stats</span>
            </div>

            {/* Card Rows */}
            {filteredCards.map((item) => {
              // Safety check - should never happen but prevents crashes
              if (!item.card) {
                return null;
              }

              const winRate =
                item.winCount + item.loseCount > 0
                  ? (
                      (item.winCount / (item.winCount + item.loseCount)) *
                      100
                    ).toFixed(0)
                  : "-";

              return (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-3 px-4 py-3 bg-base-200 hover:bg-base-300 rounded-lg transition-colors"
                >
                  {/* Card Image */}
                  <div className="col-span-1">
                    <CardImage card={item.card} size="sm" />
                  </div>

                  {/* Card Number */}
                  <span className="col-span-1 opacity-70 self-center">
                    {item.card.number}
                  </span>

                  {/* Name & Info */}
                  <div className="col-span-2 self-center">
                    <div className="font-medium">{item.card.name}</div>
                    <div className="text-xs opacity-70">
                      {item.card.specialty || item.card.level || "-"}
                    </div>
                  </div>

                  {/* Type Badge */}
                  <span className="col-span-1 self-center">
                    <span
                      className={`badge ${
                        item.card.type === "digimon"
                          ? "badge-primary"
                          : "badge-secondary"
                      }`}
                    >
                      {item.card.type}
                    </span>
                  </span>

                  {/* Owned Quantity */}
                  <span className="col-span-1 font-semibold self-center">
                    x{item.numOwned}
                  </span>

                  {/* In Decks Count */}
                  <span className="col-span-1 self-center">
                    {item.inDeckCount > 0 ? (
                      <span className="badge badge-info">
                        {item.inDeckCount}
                      </span>
                    ) : (
                      <span className="opacity-50">-</span>
                    )}
                  </span>

                  {/* Win/Loss */}
                  <div className="col-span-2 self-center">
                    <span className="text-success">{item.winCount}W</span>
                    {" / "}
                    <span className="text-error">{item.loseCount}L</span>
                    <span className="opacity-50 text-xs ml-1">({winRate}%)</span>
                  </div>

                  {/* Best Stats */}
                  <div className="col-span-3 text-sm self-center">
                    {item.card.type === "digimon" ? (
                      <div className="flex gap-2 text-xs">
                        <span>
                          HP:{" "}
                          <span className="text-primary font-semibold">
                            {item.highestHp || item.card.hp}
                          </span>
                        </span>
                        <span>
                          C:{" "}
                          <span className="text-primary font-semibold">
                            {item.highestC || item.card.cPow}
                          </span>
                        </span>
                        <span>
                          T:{" "}
                          <span className="text-primary font-semibold">
                            {item.highestT || item.card.tPow}
                          </span>
                        </span>
                        <span>
                          X:{" "}
                          <span className="text-primary font-semibold">
                            {item.highestX || item.card.xPow}
                          </span>
                        </span>
                      </div>
                    ) : (
                      <span className="opacity-50">-</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer Info */}
        <div className="mt-4 text-center opacity-70">
          Showing {filteredCards.length} of {cards.length} cards
        </div>
      </div>
    </main>
  );
}

export default CardInventory;
