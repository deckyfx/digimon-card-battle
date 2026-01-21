import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eden } from "@react-app/lib/api";
import { CardView } from "../components/CardView";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import type { MasterCard } from "@db/schema";

interface Player {
  id: string;
  name: string;
  displayName: string;
}

/**
 * Give Cards page - Admin tool to give cards to players
 */
function GiveCards() {
  const navigate = useNavigate();
  const [players, setPlayers] = useState<Player[]>([]);
  const [cards, setCards] = useState<MasterCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlayer, setSelectedPlayer] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("");
  const [rankFilter, setRankFilter] = useState("");
  const [optionTypeFilter, setOptionTypeFilter] = useState("");
  const [giving, setGiving] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    loadPlayers();
  }, []);

  useEffect(() => {
    loadCards();
  }, [page, search, typeFilter, specialtyFilter, rankFilter, optionTypeFilter]);

  const loadPlayers = async () => {
    try {
      const playersRes = await Eden.api.players.get();
      if (playersRes.data?.success) {
        // Deduplicate players by ID (in case of duplicate data)
        const uniquePlayers = Array.from(
          new Map(playersRes.data.data.map((p) => [p.id, p])).values(),
        );
        setPlayers(uniquePlayers);
      }
    } catch (err) {
      console.error("Failed to load players:", err);
      setMessage({
        type: "error",
        text: "Failed to load players",
      });
    }
  };

  const loadCards = async () => {
    try {
      setLoading(true);

      const cardsRes = await Eden.api["master-cards"].get({
        query: {
          page,
          limit: 50,
          search: search || undefined,
          specialty: specialtyFilter || undefined,
          rank: rankFilter || undefined,
          optionType: optionTypeFilter || undefined,
        },
      });

      if (cardsRes.data?.success) {
        let filteredCards = cardsRes.data.data;

        // Apply type filter client-side if needed
        if (typeFilter) {
          filteredCards = filteredCards.filter((card) => card.type === typeFilter);
        }

        setCards(filteredCards);
        setTotal(cardsRes.data.pagination.total);
        setTotalPages(cardsRes.data.pagination.totalPages);
      }
    } catch (err) {
      console.error("Failed to load cards:", err);
      setMessage({
        type: "error",
        text: "Failed to load cards",
      });
    } finally {
      setLoading(false);
    }
  };

  const giveCard = async (cardId: string) => {
    if (!selectedPlayer) {
      setMessage({
        type: "error",
        text: "Please select a player first",
      });
      return;
    }

    try {
      setGiving(cardId);
      setMessage(null);

      const { data, error } = await Eden.api.admin.giftcard.post({
        playerId: selectedPlayer,
        cardId,
        quantity,
      });

      if (error || !data?.success) {
        throw new Error(data?.message || "Failed to give card");
      }

      const card = cards.find((c) => c.number === cardId);
      setMessage({
        type: "success",
        text: `Successfully gave ${quantity}x ${card?.name || cardId}!`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to give card",
      });
    } finally {
      setGiving(null);
    }
  };

  const handleSearchChange = (newSearch: string) => {
    setSearch(newSearch);
    setPage(1);
  };

  const handleTypeFilterChange = (newFilter: string) => {
    setTypeFilter(newFilter);
    setPage(1);
  };

  const handleSpecialtyFilterChange = (newFilter: string) => {
    setSpecialtyFilter(newFilter);
    setPage(1);
  };

  const handleRankFilterChange = (newFilter: string) => {
    setRankFilter(newFilter);
    setPage(1);
  };

  const handleOptionTypeFilterChange = (newFilter: string) => {
    setOptionTypeFilter(newFilter);
    setPage(1);
  };

  return (
    <main className="min-h-screen bg-base-100 p-8">
      {/* Theme Switcher */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeSwitcher />
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold">
              <i className="fa-solid fa-gift mr-2"></i>
              Give Cards to Player
            </h1>
            <p className="text-sm opacity-70 mt-1">
              Admin tool - Give cards to any player
            </p>
          </div>
          <button onClick={() => navigate(-1)} className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Admin
          </button>
        </div>

        {/* Warning Banner */}
        <div className="alert alert-warning mb-6">
          <i className="fa-solid fa-triangle-exclamation"></i>
          <div>
            <div className="font-semibold">Admin Mode</div>
            <div className="text-sm">
              This page is for testing purposes. Cards given here bypass normal
              game mechanics.
            </div>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div
            className={`alert mb-6 ${
              message.type === "success" ? "alert-success" : "alert-error"
            }`}
          >
            <i
              className={`fa-solid ${
                message.type === "success"
                  ? "fa-check-circle"
                  : "fa-exclamation-circle"
              }`}
            ></i>
            <span>{message.text}</span>
          </div>
        )}

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
          {/* Player Selection */}
          <select
            value={selectedPlayer}
            onChange={(e) => setSelectedPlayer(e.target.value)}
            className="select select-bordered select-sm"
          >
            <option value="">Select Player</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.displayName || player.name}
              </option>
            ))}
          </select>

          {/* Search */}
          <input
            type="text"
            placeholder="Search by name..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="input input-bordered input-sm"
          />

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => handleTypeFilterChange(e.target.value)}
            className="select select-bordered select-sm"
          >
            <option value="">All Types</option>
            <option value="digimon">Digimon</option>
            <option value="option">Option</option>
          </select>

          {/* Specialty Filter (for digimon) */}
          <select
            value={specialtyFilter}
            onChange={(e) => handleSpecialtyFilterChange(e.target.value)}
            className="select select-bordered select-sm"
            disabled={typeFilter === "option"}
          >
            <option value="">All Specialties</option>
            <option value="Fire">Fire</option>
            <option value="Ice">Ice</option>
            <option value="Nature">Nature</option>
            <option value="Darkness">Darkness</option>
            <option value="Rare">Rare</option>
          </select>

          {/* Rank Filter (for digimon) */}
          <select
            value={rankFilter}
            onChange={(e) => handleRankFilterChange(e.target.value)}
            className="select select-bordered select-sm"
            disabled={typeFilter === "option"}
          >
            <option value="">All Ranks</option>
            <option value="partner">Partner</option>
            <option value="Rookie">Rookie</option>
            <option value="Champion">Champion</option>
            <option value="Ultimate">Ultimate</option>
            <option value="Mega">Mega</option>
          </select>

          {/* Option Type Filter (for options) */}
          <select
            value={optionTypeFilter}
            onChange={(e) => handleOptionTypeFilterChange(e.target.value)}
            className="select select-bordered select-sm"
            disabled={typeFilter === "digimon"}
          >
            <option value="">All Option Types</option>
            <option value="digivolve">Digivolve</option>
            <option value="regular">Regular</option>
          </select>
        </div>

        {/* Quantity Control */}
        <div className="flex items-center gap-2 mb-6">
          <label className="text-sm font-medium">Quantity:</label>
          <input
            type="number"
            min="1"
            max="99"
            value={quantity}
            onChange={(e) =>
              setQuantity(
                Math.max(1, Math.min(99, parseInt(e.target.value) || 1)),
              )
            }
            className="input input-bordered input-sm w-20 text-center"
          />
        </div>

        {/* Card Grid with Loading Overlay */}
        <div className="relative">
          {loading && (
            <div className="absolute inset-0 bg-base-100 bg-opacity-75 flex items-center justify-center rounded-lg z-10">
              <div className="text-center">
                <span className="loading loading-spinner loading-lg"></span>
                <p className="mt-4 opacity-70">Loading cards...</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {cards.map((card) => {
              const isGiving = giving === card.number;

              return (
                <div
                  key={card.number}
                  className="card bg-base-200 shadow-md hover:shadow-xl transition-shadow"
                >
                  <div className="card-body p-4">
                    <div className="flex items-center gap-3 mb-2">
                      <CardView card={card} size="sm" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm opacity-70">
                            #{card.number}
                          </span>
                          <span
                            className={`badge badge-sm ${
                              card.type === "digimon"
                                ? "badge-primary"
                                : "badge-secondary"
                            }`}
                          >
                            {card.type}
                          </span>
                        </div>
                        <div className="font-medium">{card.name}</div>
                        <div className="text-xs opacity-70">
                          {card.specialty || card.level || "-"}
                        </div>
                      </div>
                    </div>
                    <div className="card-actions justify-end">
                      <button
                        onClick={() => giveCard(card.number)}
                        disabled={isGiving || !selectedPlayer}
                        className="btn btn-primary btn-sm"
                      >
                        {isGiving ? (
                          <>
                            <span className="loading loading-spinner loading-xs"></span>
                            Giving...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-plus mr-1"></i>
                            Give {quantity}x
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between gap-4 mt-6">
          <div className="text-sm opacity-70">
            Showing {cards.length === 0 ? 0 : (page - 1) * 50 + 1} -{" "}
            {Math.min(page * 50, total)} of {total} cards
          </div>

          <div className="join">
            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(1)}
              disabled={page === 1 || loading}
            >
              <i className="fa-solid fa-angles-left"></i>
            </button>
            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(page - 1)}
              disabled={page === 1 || loading}
            >
              <i className="fa-solid fa-angle-left"></i>
            </button>

            <button className="join-item btn btn-sm btn-disabled">
              Page {page} of {totalPages}
            </button>

            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages || loading}
            >
              <i className="fa-solid fa-angle-right"></i>
            </button>
            <button
              className="join-item btn btn-sm"
              onClick={() => setPage(totalPages)}
              disabled={page >= totalPages || loading}
            >
              <i className="fa-solid fa-angles-right"></i>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default GiveCards;
