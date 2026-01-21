import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import type { DeckWithDetails } from "@dbstore/DeckStore";
import type { PlayerCardWithDetails } from "@dbstore/PlayerCardStore";

/**
 * Manage Decks page
 * Create, edit, delete, and manage player decks
 */
function ManageDecks() {
  const player = usePlayer();
  const [decks, setDecks] = useState<DeckWithDetails[]>([]);
  const [cards, setCards] = useState<PlayerCardWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI State
  const [editingDeck, setEditingDeck] = useState<DeckWithDetails | null>(null);
  const [renamingDeck, setRenamingDeck] = useState<DeckWithDetails | null>(
    null,
  );
  const [renameValue, setRenameValue] = useState("");
  const [showNewDeckForm, setShowNewDeckForm] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");

  useEffect(() => {
    if (player) {
      loadData();
    }
  }, [player]);

  const loadData = async () => {
    if (!player) return;

    try {
      setLoading(true);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const createDeck = async () => {
    if (!player || !newDeckName.trim()) return;

    try {
      const { data, error: apiError } = await Eden.api.decks.player({ playerId: player.id }).post({
        name: newDeckName.trim(),
      });

      if (apiError) throw new Error(String(apiError.value));

      if (data?.success && data.data) {
        setDecks([...decks, data.data]);
        setNewDeckName("");
        setShowNewDeckForm(false);
      } else {
        alert(data?.message || "Failed to create deck");
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create deck");
    }
  };

  const renameDeck = async () => {
    if (!renamingDeck || !renameValue.trim()) return;

    try {
      const { data, error: apiError } = await Eden.api.decks.update({ deckId: renamingDeck.id }).rename.put({
        name: renameValue.trim(),
      });

      if (apiError) throw new Error(String(apiError.value));

      if (data?.success && data.data) {
        setDecks(
          decks.map((d) =>
            d.id === renamingDeck.id ? { ...d, ...data.data } : d,
          ),
        );
        setRenamingDeck(null);
        setRenameValue("");
      } else {
        alert(data?.message || "Failed to rename deck");
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to rename deck");
    }
  };

  const deleteDeck = async (deck: DeckWithDetails) => {
    if (!player) return;
    if (!confirm(`Delete deck "${deck.name}"?`)) return;

    try {
      const { data, error: apiError } = await Eden.api.decks.delete({ deckId: deck.id }).delete({
        playerId: player.id,
      });

      if (apiError) throw new Error(String(apiError.value));

      if (data?.success) {
        setDecks(decks.filter((d) => d.id !== deck.id));
      } else {
        alert(data?.message || "Failed to delete deck");
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete deck");
    }
  };

  const setActiveDeck = async (deckId: string) => {
    if (!player) return;

    try {
      const { data, error: apiError } = await Eden.api.decks
        .player({ playerId: player.id })
        .active.post({
          deckId,
        });

      if (apiError) throw new Error(String(apiError.value));

      if (data?.success) {
        // Refresh decks to get updated active status
        loadData();
      } else {
        alert(data?.message || "Failed to set active deck");
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to set active deck");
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
          <Link to="/" className="btn btn-ghost mt-4">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Home
          </Link>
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
                onRename={() => {
                  setRenamingDeck(deck);
                  setRenameValue(deck.name);
                }}
                onDelete={() => deleteDeck(deck)}
                onSetActive={() => setActiveDeck(deck.id)}
              />
            ))}
          </div>
        )}

        {/* Rename Modal */}
        {renamingDeck && (
          <div className="modal modal-open">
            <div className="modal-box">
              <h3 className="font-bold text-lg mb-4">Rename Deck</h3>
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && renameDeck()}
                className="input input-bordered w-full mb-4"
                autoFocus
              />
              <div className="modal-action">
                <button onClick={renameDeck} className="btn btn-primary">
                  Save
                </button>
                <button
                  onClick={() => {
                    setRenamingDeck(null);
                    setRenameValue("");
                  }}
                  className="btn"
                >
                  Cancel
                </button>
              </div>
            </div>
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
  onRename: () => void;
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
  const { stats } = deck;
  const winRate =
    deck.winCount + deck.loseCount > 0
      ? Math.round((deck.winCount / (deck.winCount + deck.loseCount)) * 100)
      : 0;

  return (
    <div
      className={`card bg-base-200 shadow-xl ${isActive ? "ring-2 ring-primary" : ""}`}
    >
      <div className="card-body">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-bold">{deck.name}</h3>
              {isActive && <span className="badge badge-primary">Active</span>}
            </div>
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
              Edit
            </button>
            <button onClick={onRename} className="btn btn-ghost btn-sm">
              <i className="fa-solid fa-signature mr-1"></i>
              Rename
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

        {/* Color Breakdown */}
        {stats.totalCards > 0 && (
          <div>
            <div className="text-xs opacity-70 mb-1">Colors</div>
            <div className="flex gap-3 flex-wrap text-sm">
              {stats.fireCount > 0 && (
                <span className="text-error">Fire: {stats.fireCount}</span>
              )}
              {stats.iceCount > 0 && (
                <span className="text-info">Ice: {stats.iceCount}</span>
              )}
              {stats.natureCount > 0 && (
                <span className="text-success">
                  Nature: {stats.natureCount}
                </span>
              )}
              {stats.darknessCount > 0 && (
                <span>Dark: {stats.darknessCount}</span>
              )}
              {stats.rareCount > 0 && (
                <span className="text-warning">Rare: {stats.rareCount}</span>
              )}
            </div>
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

  const addCard = (cardId: string) => {
    if (deckCards.length >= 30) return;

    // Check if we can add this card
    const inDeckCount = deckCards.filter((id) => id === cardId).length;
    const playerCard = playerCards.find((c) => c.cardId === cardId);

    if (!playerCard) {
      alert("You don't own this card");
      return;
    }

    if (inDeckCount >= 4) {
      alert("Maximum 4 copies per card");
      return;
    }

    if (inDeckCount >= playerCard.numOwned) {
      alert(`You only own ${playerCard.numOwned} of this card`);
      return;
    }

    setDeckCards([...deckCards, cardId]);
  };

  const removeCard = (index: number) => {
    setDeckCards(deckCards.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (deckCards.length !== 30) {
      setSaveError(
        `Deck must have exactly 30 cards (currently ${deckCards.length})`,
      );
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);

      const { data, error: apiError } = await Eden.api.decks.update({ deckId: deck.id }).cards.put({
        playerId,
        cards: deckCards,
      });

      if (apiError) throw new Error(String(apiError.value));

      if (data?.success && data.data) {
        onSave(data.data);
      } else {
        setSaveError(data?.message || "Failed to save deck");
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save deck");
    } finally {
      setSaving(false);
    }
  };

  const getInDeckCount = (cardId: string) => {
    return deckCards.filter((id) => id === cardId).length;
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-6xl">
        <h3 className="font-bold text-lg mb-4">
          Edit Deck: {deck.name}
          <span className="ml-2 text-sm font-normal opacity-70">
            ({deckCards.length}/30 cards)
          </span>
        </h3>

        {saveError && (
          <div className="alert alert-error mb-4">
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{saveError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          {/* Current Deck */}
          <div>
            <h4 className="font-semibold mb-2">
              Current Deck ({deckCards.length}/30)
            </h4>
            <div className="bg-base-300 rounded-lg p-4 max-h-96 overflow-y-auto">
              {deckCards.length === 0 ? (
                <p className="text-center opacity-50">Empty deck</p>
              ) : (
                <div className="space-y-1">
                  {deckCards.map((cardId, index) => {
                    const card = playerCards.find((c) => c.cardId === cardId);
                    return (
                      <div
                        key={index}
                        className="flex items-center justify-between bg-base-200 p-2 rounded"
                      >
                        <span className="text-sm">
                          {card?.card.name || cardId}
                        </span>
                        <button
                          onClick={() => removeCard(index)}
                          className="btn btn-ghost btn-xs text-error"
                        >
                          <i className="fa-solid fa-times"></i>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Available Cards */}
          <div>
            <h4 className="font-semibold mb-2">Available Cards</h4>
            <div className="bg-base-300 rounded-lg p-4 max-h-96 overflow-y-auto">
              <div className="space-y-1">
                {playerCards.map((playerCard) => {
                  const inDeck = getInDeckCount(playerCard.cardId);
                  const available = playerCard.numOwned - inDeck;

                  return (
                    <div
                      key={playerCard.id}
                      className="flex items-center justify-between bg-base-200 p-2 rounded"
                    >
                      <div>
                        <div className="text-sm font-medium">
                          {playerCard.card.name}
                        </div>
                        <div className="text-xs opacity-70">
                          {inDeck}/{playerCard.numOwned} in deck
                        </div>
                      </div>
                      <button
                        onClick={() => addCard(playerCard.cardId)}
                        disabled={
                          available === 0 ||
                          inDeck >= 4 ||
                          deckCards.length >= 30
                        }
                        className="btn btn-primary btn-xs"
                      >
                        <i className="fa-solid fa-plus"></i>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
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

export default ManageDecks;
