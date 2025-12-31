import React, { useState, useEffect } from "react";
import { decksApi, playersApi, cardsApi, type PlayerDeck, type PlayerDetail, type Card, type PlayerCard } from "../api";
import { navigate } from "../App";
import { ALL_ARMOR_CARD_IDS } from "../../system/PartnerConfig";
import { CardFrame } from "../components/CardFrame";

interface Props {
  playerId: string;
}

const MAX_COPIES_PER_CARD = 4;

/**
 * Manage Decks page - Create, edit, delete, rename decks with validation
 */
export function ManageDecks({ playerId }: Props) {
  const [player, setPlayer] = useState<PlayerDetail | null>(null);
  const [decks, setDecks] = useState<PlayerDeck[]>([]);
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingDeck, setEditingDeck] = useState<PlayerDeck | null>(null);
  const [renamingDeck, setRenamingDeck] = useState<PlayerDeck | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [newDeckName, setNewDeckName] = useState("");
  const [showNewDeckForm, setShowNewDeckForm] = useState(false);

  useEffect(() => {
    loadData();
  }, [playerId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [playerData, decksData, cardsData] = await Promise.all([
        playersApi.getById(playerId),
        decksApi.getByPlayer(playerId),
        cardsApi.getAll(),
      ]);
      setPlayer(playerData);
      setDecks(decksData.decks);
      setAllCards(cardsData.cards);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const createDeck = async () => {
    if (!newDeckName.trim()) return;
    try {
      const deck = await decksApi.create({ playerId, name: newDeckName.trim() });
      setDecks([...decks, deck]);
      setNewDeckName("");
      setShowNewDeckForm(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create deck");
    }
  };

  const renameDeck = async () => {
    if (!renamingDeck || !renameValue.trim()) return;
    try {
      const updated = await decksApi.rename(renamingDeck.id, renameValue.trim());
      setDecks(decks.map((d) => (d.id === renamingDeck.id ? updated : d)));
      setRenamingDeck(null);
      setRenameValue("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to rename deck");
    }
  };

  const deleteDeck = async (deckId: string, name: string) => {
    if (!confirm(`Delete deck "${name}"?`)) return;
    try {
      await decksApi.delete(deckId);
      setDecks(decks.filter((d) => d.id !== deckId));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete deck");
    }
  };

  const updateDeckCards = async (deckId: string, cards: string[]) => {
    try {
      const updated = await decksApi.update(deckId, { cards });
      setDecks(decks.map((d) => (d.id === deckId ? updated : d)));
      setEditingDeck(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update deck");
    }
  };

  const getCardName = (cardId: string) => {
    const card = allCards.find((c) => c.number === cardId);
    return card ? card.name : cardId;
  };

  const setActiveDeck = async (deckId: string | null) => {
    try {
      const updated = await playersApi.setActiveDeck(playerId, deckId);
      setPlayer((prev) => prev ? { ...prev, activeDeckId: updated.activeDeckId } : null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to set active deck");
    }
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Manage Decks</h2>
          <p className="text-muted-foreground">{player?.name}'s Decks</p>
        </div>
        <button
          onClick={() => navigate(`/players/${playerId}`)}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Player
        </button>
      </div>

      {/* Add New Deck Button */}
      {!showNewDeckForm ? (
        <button
          onClick={() => setShowNewDeckForm(true)}
          disabled={decks.length >= 3}
          className="mb-6 bg-primary hover:bg-primary/80 text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          + Add New Deck {decks.length >= 3 && "(Max 3)"}
        </button>
      ) : (
        <div className="mb-6 p-4 bg-card border border-border rounded-lg">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Deck name"
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              className="flex-1 px-4 py-2 bg-background border border-border rounded-lg text-foreground"
              onKeyDown={(e) => e.key === "Enter" && createDeck()}
              autoFocus
            />
            <button
              onClick={createDeck}
              className="bg-primary hover:bg-primary/80 text-white px-4 py-2 rounded-lg"
            >
              Create
            </button>
            <button
              onClick={() => {
                setShowNewDeckForm(false);
                setNewDeckName("");
              }}
              className="bg-muted text-foreground px-4 py-2 rounded-lg"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Deck List */}
      {decks.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No decks yet. Create one to get started!
        </div>
      ) : (
        <div className="space-y-4">
          {decks.map((deck) => (
            <DeckCard
              key={deck.id}
              deck={deck}
              isActive={player?.activeDeckId === deck.id}
              onEdit={() => setEditingDeck(deck)}
              onRename={() => {
                setRenamingDeck(deck);
                setRenameValue(deck.name);
              }}
              onDelete={() => deleteDeck(deck.id, deck.name)}
              onSetActive={() => setActiveDeck(deck.id)}
              getCardName={getCardName}
            />
          ))}
        </div>
      )}

      {/* Rename Modal */}
      {renamingDeck && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-card border border-border rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Rename Deck</h3>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-4 py-2 bg-background border border-border rounded-lg text-foreground mb-4"
              onKeyDown={(e) => e.key === "Enter" && renameDeck()}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={renameDeck}
                className="flex-1 bg-primary hover:bg-primary/80 text-white py-2 rounded-lg"
              >
                Save
              </button>
              <button
                onClick={() => {
                  setRenamingDeck(null);
                  setRenameValue("");
                }}
                className="px-6 py-2 bg-muted text-foreground rounded-lg"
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
          playerCards={player.cards}
          allCards={allCards}
          onSave={(cards) => updateDeckCards(editingDeck.id, cards)}
          onCancel={() => setEditingDeck(null)}
        />
      )}
    </div>
  );
}

/**
 * Deck card component showing stats
 */
interface DeckCardProps {
  deck: PlayerDeck;
  isActive: boolean;
  onEdit: () => void;
  onRename: () => void;
  onDelete: () => void;
  onSetActive: () => void;
  getCardName: (cardId: string) => string;
}

function DeckCard({ deck, isActive, onEdit, onRename, onDelete, onSetActive, getCardName }: DeckCardProps) {
  const { stats } = deck;
  const winRate = deck.winCount + deck.loseCount > 0
    ? Math.round((deck.winCount / (deck.winCount + deck.loseCount)) * 100)
    : 0;

  return (
    <div className={`bg-card border rounded-lg p-4 ${isActive ? "border-primary border-2" : "border-border"}`}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-lg">{deck.name}</h3>
            {isActive && (
              <span className="bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full font-medium">
                Active
              </span>
            )}
          </div>
          <div className="flex gap-4 text-sm text-muted-foreground mt-1">
            <span className={stats.isComplete ? "text-nature" : "text-fire"}>
              {stats.totalCards}/30 cards
            </span>
            <span>
              <span className="text-nature">{deck.winCount}W</span>
              {" / "}
              <span className="text-fire">{deck.loseCount}L</span>
              <span className="text-muted-foreground ml-1">({winRate}%)</span>
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          {!isActive && stats.isComplete && (
            <button
              onClick={onSetActive}
              className="bg-nature/20 hover:bg-nature/30 text-nature px-3 py-1 rounded text-sm"
            >
              Set Active
            </button>
          )}
          <button
            onClick={onRename}
            className="bg-muted hover:bg-muted/80 text-foreground px-3 py-1 rounded text-sm"
          >
            Rename
          </button>
          <button
            onClick={onEdit}
            className="bg-primary/20 hover:bg-primary/30 text-primary px-3 py-1 rounded text-sm"
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            className="bg-destructive/20 hover:bg-destructive/30 text-destructive px-3 py-1 rounded text-sm"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4 mb-3">
        {/* Type breakdown */}
        <div className="text-sm">
          <div className="text-muted-foreground mb-1">Type</div>
          <div className="flex gap-3">
            <span>
              <span className="text-primary font-medium">{stats.digimonCount}</span> Digimon
            </span>
            <span>
              <span className="text-rare font-medium">{stats.optionCount}</span> Option
            </span>
          </div>
        </div>

        {/* Rarity breakdown */}
        <div className="text-sm">
          <div className="text-muted-foreground mb-1">Rarity</div>
          <div className="flex gap-3">
            <span className="text-rare">R: {stats.rCount}</span>
            <span className="text-ice">C: {stats.cCount}</span>
            <span>U: {stats.uCount}</span>
          </div>
        </div>
      </div>

      {/* Color breakdown */}
      <div className="text-sm mb-3">
        <div className="text-muted-foreground mb-1">Colors</div>
        <div className="flex gap-3 flex-wrap">
          {stats.fireCount > 0 && (
            <span className="text-fire">Fire: {stats.fireCount}</span>
          )}
          {stats.iceCount > 0 && (
            <span className="text-ice">Ice: {stats.iceCount}</span>
          )}
          {stats.natureCount > 0 && (
            <span className="text-nature">Nature: {stats.natureCount}</span>
          )}
          {stats.darknessCount > 0 && (
            <span className="text-darkness">Dark: {stats.darknessCount}</span>
          )}
          {stats.rareCount > 0 && (
            <span className="text-rare">Rare: {stats.rareCount}</span>
          )}
          {stats.fireCount === 0 && stats.iceCount === 0 && stats.natureCount === 0 &&
           stats.darknessCount === 0 && stats.rareCount === 0 && (
            <span className="text-muted-foreground">None</span>
          )}
        </div>
      </div>

      {/* Card preview */}
      {deck.cards.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {deck.cards.slice(0, 10).map((cardId, idx) => (
            <span key={idx} className="bg-muted px-2 py-0.5 rounded text-xs">
              {getCardName(cardId)}
            </span>
          ))}
          {deck.cards.length > 10 && (
            <span className="text-muted-foreground text-xs">
              +{deck.cards.length - 10} more
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Deck editor with 10x3 card image grid
 */
interface DeckEditorProps {
  deck: PlayerDeck;
  playerCards: PlayerCard[];
  allCards: Card[];
  onSave: (cards: string[]) => void;
  onCancel: () => void;
}

function DeckEditor({ deck, playerCards, allCards, onSave, onCancel }: DeckEditorProps) {
  const [deckCards, setDeckCards] = useState<string[]>(deck.cards);
  const [showAddCard, setShowAddCard] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = useState({ x: 0, y: 0 });
  const [saveError, setSaveError] = useState<string | null>(null);

  const getCard = (cardId: string): Card | undefined => {
    return allCards.find((c) => c.number === cardId);
  };

  // Level priority: U (Ultimate) > C (Champion) > R (Rookie) > Option cards
  const getLevelPriority = (card: Card | undefined): number => {
    if (!card) return 999;
    if (card.type === "option") return 4;
    switch (card.level) {
      case "U": return 1;
      case "C": return 2;
      case "R": return 3;
      default: return 5;
    }
  };

  // Sort and update the actual deck cards
  const handleSort = (sortType: "none" | "id" | "name" | "level") => {
    if (sortType === "none") return;

    const sorted = [...deckCards].sort((a, b) => {
      const cardA = getCard(a);
      const cardB = getCard(b);

      switch (sortType) {
        case "id":
          return a.localeCompare(b, undefined, { numeric: true });
        case "name":
          return (cardA?.name || "").localeCompare(cardB?.name || "");
        case "level":
          const levelDiff = getLevelPriority(cardA) - getLevelPriority(cardB);
          if (levelDiff !== 0) return levelDiff;
          // Secondary sort by name within same level
          return (cardA?.name || "").localeCompare(cardB?.name || "");
        default:
          return 0;
      }
    });

    setHoveredIndex(null);
    setDeckCards(sorted);
  };

  // Get the currently hovered card based on index
  const hoveredCard = hoveredIndex !== null && deckCards[hoveredIndex]
    ? getCard(deckCards[hoveredIndex])
    : null;

  // Count digimon cards in deck
  const digimonCount = deckCards.reduce((count, cardId) => {
    const card = getCard(cardId);
    return card?.type === "digimon" ? count + 1 : count;
  }, 0);

  // Validation check for saving
  const validateDeck = (): { valid: boolean; error?: string } => {
    if (deckCards.length < 30) {
      return { valid: false, error: `Deck must have exactly 30 cards (currently ${deckCards.length})` };
    }
    if (digimonCount === 0) {
      return { valid: false, error: "Deck must have at least 1 Digimon card" };
    }
    return { valid: true };
  };

  const handleSave = () => {
    const validation = validateDeck();
    if (!validation.valid) {
      setSaveError(validation.error || "Invalid deck");
      return;
    }
    setSaveError(null);
    onSave(deckCards);
  };

  const getOwnedQuantity = (cardId: string): number => {
    const owned = playerCards.find((c) => c.cardId === cardId);
    return owned?.numOwned || 0;
  };

  const getInDeckCount = (cardId: string): number => {
    return deckCards.filter((id) => id === cardId).length;
  };

  const removeCard = (index: number) => {
    setDeckCards(deckCards.filter((_, i) => i !== index));
    // Don't clear hoveredIndex - it will automatically show the shifted card
  };

  const addCard = (cardId: string) => {
    if (deckCards.length >= 30) return;
    setDeckCards([...deckCards, cardId]);
  };

  const handleCardHover = (index: number, event: React.MouseEvent) => {
    setHoveredIndex(index);
    setHoverPosition({ x: event.clientX, y: event.clientY });
  };

  // Generate 30 slots (10x3 grid)
  const slots = Array.from({ length: 30 }, (_, i) => deckCards[i] || null);

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-card border border-border rounded-lg p-6 max-w-6xl w-full max-h-[95vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-bold">{deck.name}</h3>
            <div className="flex gap-4 text-sm text-muted-foreground">
              <span className={deckCards.length === 30 ? "text-nature" : "text-fire"}>
                {deckCards.length}/30 cards
              </span>
              <span className={digimonCount > 0 ? "text-primary" : "text-fire"}>
                {digimonCount} Digimon
              </span>
            </div>
            {(deckCards.length < 30 || digimonCount === 0) && (
              <p className="text-xs text-fire mt-1">
                {deckCards.length < 30 && "Need 30 cards to save. "}
                {digimonCount === 0 && "Need at least 1 Digimon."}
              </p>
            )}
          </div>
          <div className="flex items-center gap-4">
            <select
              defaultValue=""
              onChange={(e) => {
                handleSort(e.target.value as "none" | "id" | "name" | "level");
                e.target.value = ""; // Reset to placeholder
              }}
              className="px-3 py-1.5 bg-background border border-border rounded-lg text-sm"
            >
              <option value="" disabled>Sort...</option>
              <option value="id">Sort by ID</option>
              <option value="name">Sort by Name</option>
              <option value="level">Sort by Level</option>
            </select>
            <button onClick={onCancel} className="text-muted-foreground hover:text-foreground text-2xl">
              &times;
            </button>
          </div>
        </div>

        {/* Card Grid 10x3 */}
        <div className="flex-1 overflow-auto mb-4">
          <div className="grid grid-cols-10 gap-2">
            {slots.map((cardId, index) => {
              const card = cardId ? getCard(cardId) : null;
              const isEmpty = !cardId;

              if (isEmpty) {
                return (
                  <div
                    key={index}
                    className="aspect-[3/4] rounded-lg bg-muted/30 border-2 border-dashed border-muted-foreground/30 flex items-center justify-center text-muted-foreground/50 text-xs"
                  >
                    {index + 1}
                  </div>
                );
              }

              return (
                <div key={index} className="group relative aspect-[3/4]">
                  <CardFrame
                    card={card!}
                    className="w-full h-full"
                    onMouseEnter={(e) => handleCardHover(index, e)}
                    onMouseMove={(e) => setHoverPosition({ x: e.clientX, y: e.clientY })}
                    onMouseLeave={() => setHoveredIndex(null)}
                  >
                    {/* Delete overlay */}
                    <button
                      onClick={() => removeCard(index)}
                      className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg"
                    >
                      <span className="text-destructive text-2xl font-bold">✕</span>
                    </button>
                  </CardFrame>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action buttons */}
        <div className="pt-4 border-t border-border">
          {saveError && (
            <div className="mb-3 p-2 bg-destructive/20 border border-destructive rounded-lg text-destructive text-sm">
              {saveError}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => {
                setHoveredIndex(null);
                setShowAddCard(true);
              }}
              disabled={deckCards.length >= 30}
              className="flex-1 bg-nature hover:bg-nature/80 text-white py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Add Card
            </button>
            <button
              onClick={handleSave}
              disabled={deckCards.length < 30 || digimonCount === 0}
              className="flex-1 bg-primary hover:bg-primary/80 text-white py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Save Deck
            </button>
            <button onClick={onCancel} className="px-6 py-2 bg-muted text-foreground rounded-lg">
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Hover Card Detail Tooltip */}
      {hoveredCard && (
        <CardTooltip card={hoveredCard} position={hoverPosition} />
      )}

      {/* Add Card Dialog */}
      {showAddCard && (
        <AddCardDialog
          playerCards={playerCards}
          allCards={allCards}
          deckCards={deckCards}
          onAdd={addCard}
          onClose={() => setShowAddCard(false)}
          getOwnedQuantity={getOwnedQuantity}
          getInDeckCount={getInDeckCount}
        />
      )}
    </div>
  );
}

/**
 * Card tooltip showing full details on hover
 */
interface CardTooltipProps {
  card: Card;
  position: { x: number; y: number };
}

function CardTooltip({ card, position }: CardTooltipProps) {
  // Position tooltip to avoid going off screen
  const tooltipStyle: React.CSSProperties = {
    position: "fixed",
    left: position.x + 20,
    top: position.y - 100,
    zIndex: 100,
    maxWidth: 300,
  };

  // Adjust if too close to right edge
  if (position.x > window.innerWidth - 350) {
    tooltipStyle.left = position.x - 320;
  }
  // Adjust if too close to top
  if (position.y < 120) {
    tooltipStyle.top = position.y + 20;
  }

  return (
    <div
      style={tooltipStyle}
      className="bg-card border border-border rounded-lg p-4 shadow-xl"
    >
      <div className="font-bold text-lg mb-1">{card.name}</div>
      <div className="text-sm text-muted-foreground mb-2">#{card.number}</div>

      <div className="grid grid-cols-2 gap-2 text-sm mb-2">
        <div>
          <span className="text-muted-foreground">Type:</span>{" "}
          <span className={card.type === "digimon" ? "text-primary" : "text-rare"}>
            {card.type}
          </span>
        </div>
        {card.level && (
          <div>
            <span className="text-muted-foreground">Level:</span> {card.level}
          </div>
        )}
        {card.specialty && (
          <div>
            <span className="text-muted-foreground">Specialty:</span> {card.specialty}
          </div>
        )}
        {card.hp > 0 && (
          <div>
            <span className="text-muted-foreground">HP:</span> {card.hp}
          </div>
        )}
      </div>

      {card.type === "digimon" && (
        <div className="text-sm space-y-1 mb-2">
          <div className="text-muted-foreground">Attacks:</div>
          <div className="pl-2">
            <div>○ {card.cAttack || "-"} ({card.cPow})</div>
            <div>△ {card.tAttack || "-"} ({card.tPow})</div>
            <div>✕ {card.xAttack || "-"} ({card.xPow})</div>
          </div>
        </div>
      )}

      {card.xEffect && (
        <div className="text-sm mb-1">
          <span className="text-muted-foreground">X Effect:</span>
          <div className="text-xs bg-muted p-1 rounded mt-1">{card.xEffect}</div>
        </div>
      )}

      {card.support && (
        <div className="text-sm">
          <span className="text-muted-foreground">Support:</span>
          <div className="text-xs bg-muted p-1 rounded mt-1">{card.support}</div>
        </div>
      )}
    </div>
  );
}

/**
 * Add Card Dialog with full card details
 */
interface AddCardDialogProps {
  playerCards: PlayerCard[];
  allCards: Card[];
  deckCards: string[];
  onAdd: (cardId: string) => void;
  onClose: () => void;
  getOwnedQuantity: (cardId: string) => number;
  getInDeckCount: (cardId: string) => number;
}

function AddCardDialog({
  playerCards,
  allCards,
  deckCards,
  onAdd,
  onClose,
  getOwnedQuantity,
  getInDeckCount,
}: AddCardDialogProps) {
  const [filter, setFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "digimon" | "option">("all");
  const [specialtyFilter, setSpecialtyFilter] = useState<string>("all");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [partnerOnly, setPartnerOnly] = useState(false);

  // Check if card can be added
  const canAddCard = (cardId: string): { canAdd: boolean; reason?: string } => {
    if (deckCards.length >= 30) {
      return { canAdd: false, reason: "Deck full" };
    }
    if (ALL_ARMOR_CARD_IDS.includes(cardId)) {
      return { canAdd: false, reason: "Armor not allowed" };
    }
    const inDeck = getInDeckCount(cardId);
    if (inDeck >= MAX_COPIES_PER_CARD) {
      return { canAdd: false, reason: `Max ${MAX_COPIES_PER_CARD}` };
    }
    const owned = getOwnedQuantity(cardId);
    if (owned === 0) {
      return { canAdd: false, reason: "Not owned" };
    }
    if (inDeck >= owned) {
      return { canAdd: false, reason: `Own ${owned}` };
    }
    return { canAdd: true };
  };

  // Filter available cards
  const availableCards = allCards.filter((card) => {
    const owned = getOwnedQuantity(card.number);
    if (owned === 0) return false;
    if (ALL_ARMOR_CARD_IDS.includes(card.number)) return false;
    if (typeFilter !== "all" && card.type !== typeFilter) return false;
    if (specialtyFilter !== "all" && card.specialty !== specialtyFilter) return false;
    if (levelFilter !== "all" && card.level !== levelFilter) return false;
    if (partnerOnly && !card.isPartner) return false;
    if (filter) {
      const searchLower = filter.toLowerCase();
      if (!card.name.toLowerCase().includes(searchLower) && !card.number.includes(filter)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-60">
      <div className="bg-card border border-border rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-3">
            <h3 className="text-xl font-bold">Add Card to Deck</h3>
            <span className={`text-sm font-medium px-2 py-1 rounded ${deckCards.length === 30 ? "bg-nature/20 text-nature" : "bg-muted text-muted-foreground"}`}>
              {deckCards.length}/30
            </span>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-2xl">
            &times;
          </button>
        </div>

        {/* Filters - Row 1 */}
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            placeholder="Search by name or number..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-sm"
            autoFocus
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | "digimon" | "option")}
            className="px-3 py-2 bg-background border border-border rounded-lg text-sm"
          >
            <option value="all">All Types</option>
            <option value="digimon">Digimon</option>
            <option value="option">Option</option>
          </select>
        </div>

        {/* Filters - Row 2 */}
        <div className="flex gap-2 mb-4">
          <select
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            className="px-3 py-2 bg-background border border-border rounded-lg text-sm"
          >
            <option value="all">All Specialties</option>
            <option value="Fire">Fire</option>
            <option value="Ice">Ice</option>
            <option value="Nature">Nature</option>
            <option value="Darkness">Darkness</option>
            <option value="Rare">Rare</option>
          </select>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-3 py-2 bg-background border border-border rounded-lg text-sm"
          >
            <option value="all">All Levels</option>
            <option value="R">R - Rookie</option>
            <option value="C">C - Champion</option>
            <option value="U">U - Ultimate</option>
          </select>
          <label className="flex items-center gap-2 px-3 py-2 bg-background border border-border rounded-lg text-sm cursor-pointer hover:bg-muted/50">
            <input
              type="checkbox"
              checked={partnerOnly}
              onChange={(e) => setPartnerOnly(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>Partner Only</span>
          </label>
        </div>

        {/* Card List */}
        <div className="flex-1 overflow-y-auto space-y-2">
          {availableCards.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No matching cards found
            </div>
          ) : (
            availableCards.map((card) => {
              const owned = getOwnedQuantity(card.number);
              const inDeck = getInDeckCount(card.number);
              const { canAdd, reason } = canAddCard(card.number);

              return (
                <div
                  key={card.number}
                  className="flex items-start gap-4 p-3 bg-muted/30 rounded-lg border border-border"
                >
                  {/* Card Image */}
                  <CardFrame
                    card={card}
                    size="md"
                    className="flex-shrink-0"
                  />

                  {/* Card Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold">{card.name}</span>
                      <span className="text-muted-foreground text-sm">#{card.number}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs ${
                          card.type === "digimon" ? "bg-primary/20 text-primary" : "bg-rare/20 text-rare"
                        }`}
                      >
                        {card.type}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-sm mb-2">
                      {card.level && <div><span className="text-muted-foreground">Lv:</span> {card.level}</div>}
                      {card.specialty && (
                        <div>
                          <span className="text-muted-foreground">Color:</span>{" "}
                          <span className={`text-${card.specialty.toLowerCase()}`}>{card.specialty}</span>
                        </div>
                      )}
                      {card.hp > 0 && <div><span className="text-muted-foreground">HP:</span> {card.hp}</div>}
                      {card.dpr > 0 && <div><span className="text-muted-foreground">DPR:</span> {card.dpr}</div>}
                    </div>

                    {card.type === "digimon" && (
                      <div className="text-xs text-muted-foreground mb-1">
                        ○ {card.cAttack || "-"} ({card.cPow}) · △ {card.tAttack || "-"} ({card.tPow}) · ✕ {card.xAttack || "-"} ({card.xPow})
                      </div>
                    )}

                    {card.xEffect && (
                      <div className="text-xs bg-muted p-1 rounded mb-1 truncate" title={card.xEffect}>
                        <span className="text-muted-foreground">X:</span> {card.xEffect}
                      </div>
                    )}

                    {card.support && (
                      <div className="text-xs bg-muted p-1 rounded truncate" title={card.support}>
                        <span className="text-muted-foreground">S:</span> {card.support}
                      </div>
                    )}
                  </div>

                  {/* Add Button */}
                  <div className="flex-shrink-0 text-right">
                    <div className="text-xs text-muted-foreground mb-1">
                      In Deck: {inDeck}/{MAX_COPIES_PER_CARD} · Own: {owned}
                    </div>
                    <button
                      onClick={() => {
                        onAdd(card.number);
                      }}
                      disabled={!canAdd}
                      className={`px-4 py-2 rounded-lg text-sm font-medium ${
                        canAdd
                          ? "bg-primary hover:bg-primary/80 text-white"
                          : "bg-muted text-muted-foreground cursor-not-allowed"
                      }`}
                    >
                      {canAdd ? "Add" : reason}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border flex justify-between items-center">
          <span className="text-sm text-muted-foreground">
            {availableCards.length} cards available
          </span>
          <button onClick={onClose} className="px-6 py-2 bg-muted text-foreground rounded-lg">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
