import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import type { DeckWithDetails } from "@dbstore/DeckStore";
import type { PlayerCardWithDetails } from "@dbstore/PlayerCardStore";
import { useDraggable, useDroppable } from "@react-app/hooks/useDragAndDrop";
import { MAX_COPIES_PER_CARD, DECK_SIZE } from "@constants/gameRules";
import { CardView } from "@react-app/components/CardView";
import { DeckColorBar } from "@react-app/components/DeckColorBar";
import { tryError } from "@utils/tryError";

/**
 * Manage Decks page
 * Create, edit, delete, and manage player decks
 */
function ManageDecks() {
  const navigate = useNavigate();
  const player = usePlayer();
  const [decks, setDecks] = useState<DeckWithDetails[]>([]);
  const [cards, setCards] = useState<PlayerCardWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI State
  const [editingDeck, setEditingDeck] = useState<DeckWithDetails | null>(null);
  const [showNewDeckForm, setShowNewDeckForm] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");

  useEffect(() => {
    if (player) {
      loadData();
    }
  }, [player]);

  const loadData = async () => {
    if (!player) return;

    setLoading(true);
    const [result, err] = await tryError(async () => {
      const [decksRes, cardsRes] = await Promise.all([
        Eden.api.decks.player({ playerId: player.id }).get(),
        Eden.api["player-cards"]({ playerId: player.id }).get(),
      ]);

      if (decksRes.error) throw new Error(String(decksRes.error.value));
      if (cardsRes.error) throw new Error(String(cardsRes.error.value));

      if (decksRes.data?.success && decksRes.data.data) {
        setDecks(decksRes.data.data);
      }

      if (cardsRes.data?.success && cardsRes.data.data) {
        setCards(cardsRes.data.data);
      }
    });
    setLoading(false);

    if (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    }
  };

  const createDeck = async () => {
    if (!player || !newDeckName.trim()) return;

    const [response, err] = await tryError(() =>
      Eden.api.decks.player({ playerId: player.id }).post({
        name: newDeckName.trim(),
      }),
    );

    if (err || response?.error) {
      alert(err instanceof Error ? err.message : String(response?.error?.value) || "Failed to create deck");
      return;
    }

    if (response.data?.success && response.data.data) {
      setDecks([...decks, response.data.data]);
      setNewDeckName("");
      setShowNewDeckForm(false);
    } else {
      alert(response.data?.message || "Failed to create deck");
    }
  };

  const renameDeck = async (deckId: string, newName: string) => {
    if (!newName.trim()) return false;

    const [response, err] = await tryError(() =>
      Eden.api.decks.update({ deckId }).rename.put({
        name: newName.trim(),
      }),
    );

    if (err || response?.error) {
      alert(err instanceof Error ? err.message : String(response?.error?.value) || "Failed to rename deck");
      return false;
    }

    if (response.data?.success && response.data.data) {
      setDecks(
        decks.map((d) =>
          d.id === deckId ? { ...d, ...response.data.data } : d,
        ),
      );
      return true;
    } else {
      alert(response.data?.message || "Failed to rename deck");
      return false;
    }
  };

  const deleteDeck = async (deck: DeckWithDetails) => {
    if (!player) return;
    if (!confirm(`Delete deck "${deck.name}"?`)) return;

    const [response, err] = await tryError(() =>
      Eden.api.decks.delete({ deckId: deck.id }).delete({
        playerId: player.id,
      }),
    );

    if (err || response?.error) {
      alert(err instanceof Error ? err.message : String(response?.error?.value) || "Failed to delete deck");
      return;
    }

    if (response.data?.success) {
      setDecks(decks.filter((d) => d.id !== deck.id));
    } else {
      alert(response.data?.message || "Failed to delete deck");
    }
  };

  const setActiveDeck = async (deckId: string) => {
    if (!player) return;

    const [response, err] = await tryError(() =>
      Eden.api.decks
        .player({ playerId: player.id })
        .active.post({
          deckId,
        }),
    );

    if (err || response?.error) {
      alert(err instanceof Error ? err.message : String(response?.error?.value) || "Failed to set active deck");
      return;
    }

    if (response.data?.success) {
      // Refresh decks to get updated active status
      loadData();
    } else {
      alert(response.data?.message || "Failed to set active deck");
    }
  };

  if (!player) {
    return null;
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <i className="fa-solid fa-spinner fa-spin text-4xl mb-4"></i>
          <p>Loading decks...</p>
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

  return (
    <main className="min-h-screen bg-base-100 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">
              <i className="fa-solid fa-layer-group mr-2"></i>
              Manage Decks
            </h1>
            <p className="text-lg opacity-70">
              {player.displayName} | {decks.length}/3 decks
            </p>
          </div>
          <Link to="/" className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Home
          </Link>
        </div>

        {/* Create New Deck */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            {!showNewDeckForm ? (
              <button
                onClick={() => setShowNewDeckForm(true)}
                disabled={decks.length >= 3}
                className="btn btn-primary"
              >
                <i className="fa-solid fa-plus mr-2"></i>
                Create New Deck {decks.length >= 3 && "(Maximum Reached)"}
              </button>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Deck name..."
                  value={newDeckName}
                  onChange={(e) => setNewDeckName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createDeck()}
                  className="input input-bordered flex-1"
                  autoFocus
                />
                <button onClick={createDeck} className="btn btn-primary">
                  <i className="fa-solid fa-check mr-1"></i>
                  Create
                </button>
                <button
                  onClick={() => {
                    setShowNewDeckForm(false);
                    setNewDeckName("");
                  }}
                  className="btn btn-ghost"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Deck List */}
        {decks.length === 0 ? (
          <div className="card bg-base-200 shadow-xl">
            <div className="card-body text-center">
              <i className="fa-solid fa-inbox text-6xl opacity-20 mb-4"></i>
              <p className="text-xl opacity-70">No decks yet</p>
              <p className="opacity-50">
                Create your first deck to get started!
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {decks.map((deck) => (
              <DeckCard
                key={deck.id}
                deck={deck}
                isActive={player.activeDeckId === deck.id}
                onEdit={() => setEditingDeck(deck)}
                onRename={renameDeck}
                onDelete={() => deleteDeck(deck)}
                onSetActive={() => setActiveDeck(deck.id)}
              />
            ))}
          </div>
        )}

        {/* Edit Deck Modal */}
        {editingDeck && player && (
          <DeckEditor
            deck={editingDeck}
            playerCards={cards}
            playerId={player.id}
            onSave={(updatedDeck) => {
              setDecks(
                decks.map((d) => (d.id === editingDeck.id ? updatedDeck : d)),
              );
              setEditingDeck(null);
            }}
            onCancel={() => setEditingDeck(null)}
          />
        )}
      </div>
    </main>
  );
}

/**
 * Deck Card Component
 * Shows deck information and actions
 */
interface DeckCardProps {
  deck: DeckWithDetails;
  isActive: boolean;
  onEdit: () => void;
  onRename: (deckId: string, newName: string) => Promise<boolean>;
  onDelete: () => void;
  onSetActive: () => void;
}

function DeckCard({
  deck,
  isActive,
  onEdit,
  onRename,
  onDelete,
  onSetActive,
}: DeckCardProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [deckName, setDeckName] = useState(deck.name);
  const [saving, setSaving] = useState(false);

  const { stats } = deck;
  const winRate =
    deck.winCount + deck.loseCount > 0
      ? Math.round((deck.winCount / (deck.winCount + deck.loseCount)) * 100)
      : 0;

  const handleSaveName = async () => {
    setSaving(true);
    const success = await onRename(deck.id, deckName);
    setSaving(false);
    if (success) {
      setIsEditingName(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditingName(false);
    setDeckName(deck.name);
  };

  return (
    <div
      className={`card bg-base-200 shadow-xl ${isActive ? "ring-2 ring-primary" : ""}`}
    >
      <div className="card-body">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            {isEditingName ? (
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                  className="input input-bordered input-sm max-w-xs"
                  disabled={saving}
                  autoFocus
                />
                <button
                  onClick={handleSaveName}
                  disabled={saving}
                  className="btn btn-primary btn-xs"
                >
                  {saving ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin mr-1"></i>
                      Saving
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-check mr-1"></i>
                      Save
                    </>
                  )}
                </button>
                <button
                  onClick={handleCancelEdit}
                  disabled={saving}
                  className="btn btn-ghost btn-xs"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-xl font-bold">{deck.name}</h3>
                <button
                  onClick={() => setIsEditingName(true)}
                  className="btn btn-ghost btn-xs"
                >
                  <i className="fa-solid fa-pen-to-square"></i>
                </button>
                {isActive && <span className="badge badge-primary">Active</span>}
              </div>
            )}
            <div className="flex gap-4 text-sm opacity-70 mt-1">
              <span
                className={stats.isComplete ? "text-success" : "text-error"}
              >
                {stats.totalCards}/30 cards
              </span>
              <span>
                <span className="text-success">{deck.winCount}W</span>
                {" / "}
                <span className="text-error">{deck.loseCount}L</span>
                <span className="ml-1">({winRate}%)</span>
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            {!isActive && stats.isValid && (
              <button onClick={onSetActive} className="btn btn-success btn-sm">
                <i className="fa-solid fa-check mr-1"></i>
                Set Active
              </button>
            )}
            <button onClick={onEdit} className="btn btn-primary btn-sm">
              <i className="fa-solid fa-pen mr-1"></i>
              Edit Cards
            </button>
            <button onClick={onDelete} className="btn btn-error btn-sm">
              <i className="fa-solid fa-trash mr-1"></i>
              Delete
            </button>
          </div>
        </div>

        {/* Statistics Grid */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          {/* Type Breakdown */}
          <div>
            <div className="text-xs opacity-70 mb-1">Type</div>
            <div className="flex gap-3 text-sm">
              <span>
                <span className="font-semibold text-primary">
                  {stats.digimonCount}
                </span>{" "}
                Digimon
              </span>
              <span>
                <span className="font-semibold text-secondary">
                  {stats.optionCount}
                </span>{" "}
                Option
              </span>
            </div>
          </div>

          {/* Rarity Breakdown */}
          <div>
            <div className="text-xs opacity-70 mb-1">Rarity</div>
            <div className="flex gap-3 text-sm">
              <span>R: {stats.rCount}</span>
              <span>C: {stats.cCount}</span>
              <span>U: {stats.uCount}</span>
            </div>
          </div>

          {/* Validity */}
          <div>
            <div className="text-xs opacity-70 mb-1">Status</div>
            <div className="flex gap-2">
              {stats.isComplete && (
                <span className="badge badge-success badge-sm">Complete</span>
              )}
              {stats.isValid && (
                <span className="badge badge-info badge-sm">Valid</span>
              )}
              {!stats.isComplete && (
                <span className="badge badge-warning badge-sm">Incomplete</span>
              )}
            </div>
          </div>
        </div>

        {/* Color Bar */}
        {stats.totalCards > 0 && (
          <div>
            <div className="text-xs opacity-70 mb-1">Colors</div>
            <DeckColorBar stats={stats} totalCards={stats.totalCards} />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Deck Editor Component
 * Edit deck cards with validation
 */
interface DeckEditorProps {
  deck: DeckWithDetails;
  playerCards: PlayerCardWithDetails[];
  playerId: string;
  onSave: (deck: DeckWithDetails) => void;
  onCancel: () => void;
}

function DeckEditor({
  deck,
  playerCards,
  playerId,
  onSave,
  onCancel,
}: DeckEditorProps) {
  const [deckCards, setDeckCards] = useState<string[]>(deck.cards);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Deck sort mode state
  const [deckSortMode, setDeckSortMode] = useState<"id" | "rank" | "specialty" | "type">(
    (deck.sortMode as "id" | "rank" | "specialty" | "type") || "id"
  );
  const [updatingSortMode, setUpdatingSortMode] = useState(false);

  // Pagination state
  const [availableCards, setAvailableCards] = useState<PlayerCardWithDetails[]>(playerCards);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCards, setTotalCards] = useState(0);
  const [cardsPerPage] = useState(30);
  const [loadingCards, setLoadingCards] = useState(false);

  // Filter and search state
  const [searchQuery, setSearchQuery] = useState("");
  const [combinedFilter, setCombinedFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"number" | "name" | "type" | "specialty" | "level">("number");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Parse combined filter into type, specialty, and optionType
  const parseFilter = (filter: string) => {
    if (filter === "all") {
      return { type: undefined, specialty: undefined, optionType: undefined };
    }

    const [typeValue, subValue] = filter.split(":");

    if (typeValue === "digimon") {
      if (subValue === "all") {
        return { type: "digimon", specialty: undefined, optionType: undefined };
      }
      return { type: "digimon", specialty: subValue, optionType: undefined };
    }

    if (typeValue === "option") {
      if (subValue === "all") {
        return { type: "option", specialty: undefined, optionType: undefined };
      }
      return { type: "option", specialty: undefined, optionType: subValue };
    }

    return { type: undefined, specialty: undefined, optionType: undefined };
  };

  const addCard = (cardId: string) => {
    if (deckCards.length >= 30) return;

    // Check if we can add this card
    const inDeckCount = deckCards.filter((id) => id === cardId).length;
    const playerCard = playerCards.find((c) => c.cardId === cardId);

    if (!playerCard) {
      alert("You don't own this card");
      return;
    }

    const maxAllowed = Math.min(playerCard.numOwned, MAX_COPIES_PER_CARD);
    if (inDeckCount >= maxAllowed) {
      if (playerCard.numOwned < MAX_COPIES_PER_CARD) {
        alert(`You only own ${playerCard.numOwned} of this card`);
      } else {
        alert(`Maximum ${MAX_COPIES_PER_CARD} copies per card`);
      }
      return;
    }

    setDeckCards([...deckCards, cardId]);
  };

  const removeCard = (index: number) => {
    setDeckCards(deckCards.filter((_, i) => i !== index));
  };

  // Load paginated cards when filters change
  useEffect(() => {
    loadAvailableCards();
  }, [currentPage, searchQuery, combinedFilter, sortBy, sortOrder]);

  const loadAvailableCards = async () => {
    setLoadingCards(true);
    const { type, specialty, optionType } = parseFilter(combinedFilter);
    const [response, err] = await tryError(() =>
      Eden.api["player-cards"].paginated({ playerId }).get({
        query: {
          page: currentPage,
          limit: cardsPerPage,
          search: searchQuery || undefined,
          specialty: specialty || undefined,
          type: type || undefined,
          optionType: optionType || undefined,
          sortBy,
          sortOrder,
        },
      }),
    );
    setLoadingCards(false);

    if (err || response?.error) {
      console.error("Failed to load available cards:", err || response?.error);
      // Fall back to showing all cards
      setAvailableCards(playerCards);
      return;
    }

    if (response.data?.success && response.data.data) {
      setAvailableCards(response.data.data);
      setTotalPages(response.data.pagination.totalPages);
      setTotalCards(response.data.pagination.total);
    }
  };

  const handleSortModeChange = async (newSortMode: "id" | "rank" | "specialty" | "type") => {
    setUpdatingSortMode(true);
    const [response, err] = await tryError(() =>
      Eden.api.decks.update({ deckId: deck.id }).sortmode.put({
        sortMode: newSortMode,
      }),
    );
    setUpdatingSortMode(false);

    if (err || response?.error || !response?.data?.success) {
      console.error("Failed to update sort mode:", err || response?.error);
      setSaveError(err instanceof Error ? err.message : response?.data?.message || "Failed to update sort mode");
      return;
    }

    if (response.data.data) {
      setDeckSortMode(newSortMode);
      setDeckCards(response.data.data.cards);
    }
  };

  const handleSave = async () => {
    if (deckCards.length !== DECK_SIZE) {
      setSaveError(
        `Deck must have exactly ${DECK_SIZE} cards (currently ${deckCards.length})`,
      );
      return;
    }

    setSaving(true);
    setSaveError(null);
    const [response, err] = await tryError(() =>
      Eden.api.decks.update({ deckId: deck.id }).cards.put({
        playerId,
        cards: deckCards,
      }),
    );
    setSaving(false);

    if (err || response?.error) {
      setSaveError(err instanceof Error ? err.message : String(response?.error?.value) || "Failed to save deck");
      return;
    }

    if (response.data?.success && response.data.data) {
      onSave(response.data.data);
    } else {
      setSaveError(response.data?.message || "Failed to save deck");
    }
  };

  const getInDeckCount = (cardId: string) => {
    return deckCards.filter((id) => id === cardId).length;
  };

  // Calculate deck color distribution
  const getDeckColorStats = () => {
    const stats = {
      fireCount: 0,
      iceCount: 0,
      natureCount: 0,
      darknessCount: 0,
      rareCount: 0,
    };

    deckCards.forEach((cardId) => {
      const playerCard = playerCards.find((c) => c.cardId === cardId);
      if (!playerCard) return;

      const specialty = playerCard.card.specialty?.toLowerCase();
      if (specialty === "fire") stats.fireCount++;
      else if (specialty === "ice") stats.iceCount++;
      else if (specialty === "nature") stats.natureCount++;
      else if (specialty === "dark" || specialty === "darkness") stats.darknessCount++;
      else if (specialty === "rare") stats.rareCount++;
    });

    return stats;
  };

  const deckColorStats = getDeckColorStats();

  // Drop zone for the deck
  const { isOver: isDeckOver, dropProps: deckDropProps } = useDroppable({
    accept: "card",
    onDrop: (data: { cardId: string }) => {
      addCard(data.cardId);
    },
    canDrop: (data: { cardId: string }) => {
      const inDeckCount = getInDeckCount(data.cardId);
      const playerCard = playerCards.find((c) => c.cardId === data.cardId);
      if (!playerCard) return false;

      const maxAllowed = Math.min(playerCard.numOwned, MAX_COPIES_PER_CARD);
      return deckCards.length < DECK_SIZE && inDeckCount < maxAllowed;
    },
  });

  return (
    <div className="modal modal-open">
      <div className="modal-box w-11/12 max-w-7xl h-[90vh] max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">
            Edit Deck: {deck.name}
            <span className="ml-2 text-sm font-normal opacity-70">
              ({deckCards.length}/30 cards)
            </span>
          </h3>

          {/* Deck Sort Mode Selector */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Deck Sort:</label>
            <select
              value={deckSortMode}
              onChange={(e) => handleSortModeChange(e.target.value as "id" | "rank" | "specialty" | "type")}
              disabled={updatingSortMode}
              className="select select-sm select-bordered"
            >
              <option value="id">Position (ID)</option>
              <option value="rank">Rank (Level)</option>
              <option value="specialty">Specialty</option>
              <option value="type">Type</option>
            </select>
            {updatingSortMode && (
              <i className="fa-solid fa-spinner fa-spin"></i>
            )}
          </div>
        </div>

        {saveError && (
          <div className="alert alert-error mb-4">
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{saveError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
          {/* Current Deck */}
          <div className="flex flex-col min-h-0">
            <h4 className="font-semibold mb-2">
              Current Deck ({deckCards.length}/30)
            </h4>
            <DeckColorBar
              stats={deckColorStats}
              totalCards={deckCards.length}
              className="mb-2"
            />
            <div
              {...deckDropProps}
              className={`bg-base-300 rounded-lg p-4 overflow-y-auto transition-colors flex-1 ${
                isDeckOver ? "ring-2 ring-primary bg-base-200" : ""
              }`}
            >
              {deckCards.length === 0 ? (
                <p className="text-center opacity-50">
                  Empty deck - Drag cards here or click +
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 justify-items-center">
                  {deckCards.map((cardId, index) => {
                    const playerCard = playerCards.find((c) => c.cardId === cardId);
                    if (!playerCard) return null;
                    return (
                      <DeckCardItem
                        key={index}
                        card={playerCard.card}
                        index={index}
                        onRemove={() => removeCard(index)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Available Cards */}
          <div className="flex flex-col min-h-0">
            <h4 className="font-semibold mb-2">
              Available Cards ({totalCards} total)
            </h4>

            {/* Search and Filters */}
            <div className="space-y-2 mb-2">
              {/* Search */}
              <input
                type="text"
                placeholder="Search cards..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1); // Reset to first page on search
                }}
                className="input input-sm input-bordered w-full"
              />

              {/* Filter */}
              <select
                value={combinedFilter}
                onChange={(e) => {
                  setCombinedFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="select select-sm select-bordered w-full"
              >
                <option value="all">All Cards</option>
                <optgroup label="Digimon">
                  <option value="digimon:all">All Digimon</option>
                  <option value="digimon:Fire">Fire</option>
                  <option value="digimon:Ice">Ice</option>
                  <option value="digimon:Nature">Nature</option>
                  <option value="digimon:Darkness">Darkness</option>
                  <option value="digimon:Rare">Rare</option>
                </optgroup>
                <optgroup label="Option">
                  <option value="option:all">All Options</option>
                  <option value="option:regular">Regular</option>
                  <option value="option:digivolve">Digivolve</option>
                </optgroup>
              </select>

              {/* Sort Controls */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "number" | "name" | "type" | "specialty" | "level")}
                  className="select select-sm select-bordered w-full"
                >
                  <option value="number">Sort: Card ID</option>
                  <option value="name">Sort: Name</option>
                  <option value="type">Sort: Type</option>
                  <option value="specialty">Sort: Specialty</option>
                  <option value="level">Sort: Level</option>
                </select>

                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as "asc" | "desc")}
                  className="select select-sm select-bordered w-full"
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </div>
            </div>

            {/* Cards Grid */}
            <div className="bg-base-300 rounded-lg p-4 overflow-y-auto flex-1">
              {loadingCards ? (
                <div className="flex items-center justify-center h-full">
                  <i className="fa-solid fa-spinner fa-spin text-3xl"></i>
                </div>
              ) : availableCards.length === 0 ? (
                <p className="text-center opacity-50">No cards found</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 justify-items-center">
                  {availableCards.map((playerCard) => {
                    const inDeck = getInDeckCount(playerCard.cardId);
                    const maxAllowed = Math.min(playerCard.numOwned, MAX_COPIES_PER_CARD);

                    return (
                      <AvailableCardItem
                        key={playerCard.id}
                        card={playerCard.card}
                        inDeck={inDeck}
                        owned={playerCard.numOwned}
                        canAdd={
                          inDeck < maxAllowed &&
                          deckCards.length < DECK_SIZE
                        }
                        onAdd={() => addCard(playerCard.cardId)}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-2 gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1 || loadingCards}
                  className="btn btn-sm btn-ghost"
                >
                  <i className="fa-solid fa-chevron-left"></i>
                </button>

                <span className="text-sm">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || loadingCards}
                  className="btn btn-sm btn-ghost"
                >
                  <i className="fa-solid fa-chevron-right"></i>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="modal-action">
          <button
            onClick={handleSave}
            disabled={saving || deckCards.length !== 30}
            className="btn btn-primary"
          >
            {saving ? (
              <>
                <i className="fa-solid fa-spinner fa-spin mr-2"></i>
                Saving...
              </>
            ) : (
              <>
                <i className="fa-solid fa-save mr-2"></i>
                Save Deck
              </>
            )}
          </button>
          <button onClick={onCancel} disabled={saving} className="btn">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Deck Card Item - Draggable card in the deck
 */
interface DeckCardItemProps {
  card: import("@db/schema").MasterCard;
  index: number;
  onRemove: () => void;
}

function DeckCardItem({ card, index, onRemove }: DeckCardItemProps) {
  const { isDragging, dragProps } = useDraggable({
    data: { cardId: card.number, fromDeck: true, index },
    type: "deck-card",
  });

  return (
    <div
      {...dragProps}
      className={`relative group transition-opacity ${isDragging ? "opacity-50" : ""}`}
    >
      <CardView card={card} size="md" className="cursor-move" />
      <button
        onClick={onRemove}
        className="absolute top-1 right-1 btn btn-circle btn-xs bg-error text-white opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <i className="fa-solid fa-times"></i>
      </button>
    </div>
  );
}

/**
 * Available Card Item - Draggable available card
 */
interface AvailableCardItemProps {
  card: import("@db/schema").MasterCard;
  inDeck: number;
  owned: number;
  canAdd: boolean;
  onAdd: () => void;
}

function AvailableCardItem({
  card,
  inDeck,
  owned,
  canAdd,
  onAdd,
}: AvailableCardItemProps) {
  const { isDragging, dragProps } = useDraggable({
    data: { cardId: card.number },
    type: "card",
  });

  return (
    <div
      {...dragProps}
      className={`relative group transition-opacity ${
        canAdd ? "cursor-grab active:cursor-grabbing" : "cursor-not-allowed opacity-60"
      } ${isDragging ? "opacity-50" : ""}`}
    >
      <CardView card={card} size="md" className={!canAdd ? "opacity-60" : ""} />

      {/* Type Badge */}
      <div className="absolute top-1 left-1">
        <span
          className={`badge badge-xs ${
            card.type === "digimon" ? "badge-primary" : "badge-secondary"
          }`}
        >
          {card.type === "digimon" ? "D" : "O"}
        </span>
      </div>

      {/* Owned Count */}
      <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs px-1 py-0.5 text-center">
        {inDeck}/{Math.min(owned, MAX_COPIES_PER_CARD)}
      </div>

      {/* Add Button */}
      <button
        onClick={onAdd}
        disabled={!canAdd}
        className="absolute top-1 right-1 btn btn-circle btn-xs bg-primary text-white opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <i className="fa-solid fa-plus"></i>
      </button>
    </div>
  );
}

export default ManageDecks;
