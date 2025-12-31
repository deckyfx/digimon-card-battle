import React, { useState, useEffect } from "react";
import { cardsApi, getImageUrl, type Card } from "../api";
import { navigate } from "../App";
import { CardFrame } from "../components/CardFrame";

/**
 * Card Database page - View and manage master cards
 */
export function CardDatabase() {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "digimon" | "option">("all");
  const [search, setSearch] = useState("");
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);

  useEffect(() => {
    loadCards();
  }, []);

  const loadCards = async () => {
    try {
      setLoading(true);
      const data = await cardsApi.getAll();
      setCards(data.cards);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load cards");
    } finally {
      setLoading(false);
    }
  };

  const filteredCards = cards.filter((card) => {
    if (filter !== "all" && card.type !== filter) return false;
    if (search && !card.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return <div className="text-center py-8">Loading cards...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Card Database</h2>
        <button
          onClick={() => navigate("/")}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Menu
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <input
          type="text"
          placeholder="Search by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2 bg-card border border-border rounded-lg text-foreground"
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
      </div>

      {/* Card List */}
      <div className="grid gap-2">
        <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-muted rounded-lg font-semibold text-sm items-center">
          <span className="col-span-1"></span>
          <span className="col-span-1">#</span>
          <span className="col-span-2">Name</span>
          <span className="col-span-1">Type</span>
          <span className="col-span-1">Level</span>
          <span className="col-span-1">Specialty</span>
          <span className="col-span-1">HP</span>
          <span className="col-span-1">DP</span>
          <span className="col-span-3"></span>
        </div>

        {filteredCards.map((card) => (
          <div
            key={card.number}
            className="grid grid-cols-12 gap-2 px-4 py-2 bg-card border border-border rounded-lg hover:border-primary cursor-pointer items-center"
            onClick={() => setSelectedCard(card)}
          >
            <span className="col-span-1">
              <CardFrame card={card} size="sm" />
            </span>
            <span className="col-span-1 text-muted-foreground">{card.number}</span>
            <span className="col-span-2 font-medium">{card.name}</span>
            <span className="col-span-1">
              <span
                className={`px-2 py-0.5 rounded text-xs ${
                  card.type === "digimon" ? "bg-primary/20 text-primary" : "bg-rare/20 text-rare"
                }`}
              >
                {card.type}
              </span>
            </span>
            <span className="col-span-1">{card.level || "-"}</span>
            <span className="col-span-1">{card.specialty || "-"}</span>
            <span className="col-span-1">{card.hp || "-"}</span>
            <span className="col-span-1">{card.dpr || "-"}</span>
            <span className="col-span-3 text-muted-foreground text-sm text-right">Click for details →</span>
          </div>
        ))}
      </div>

      <div className="mt-4 text-muted-foreground text-sm">
        Showing {filteredCards.length} of {cards.length} cards
      </div>

      {/* Card Detail Modal */}
      {selectedCard && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelectedCard(null)}
        >
          <div
            className="bg-card border border-border rounded-lg p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-bold">{selectedCard.name}</h3>
                <span className="text-muted-foreground">#{selectedCard.number}</span>
              </div>
              <button
                onClick={() => setSelectedCard(null)}
                className="text-muted-foreground hover:text-foreground text-2xl"
              >
                &times;
              </button>
            </div>

            <div className="flex gap-6">
              {/* Card Image */}
              <div className="flex-shrink-0">
                <CardFrame card={selectedCard} size="xl" className="shadow-lg" />
                {selectedCard.imgSrc && (
                  <a
                    href={getImageUrl(selectedCard.imgSrc)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted-foreground hover:text-primary mt-1 block truncate w-36"
                    title={selectedCard.imgSrc}
                  >
                    View full image
                  </a>
                )}
              </div>

              {/* Card Details */}
              <div className="flex-1 grid grid-cols-2 gap-4">
              <div>
                <h4 className="font-semibold mb-2 text-primary">Basic Info</h4>
                <table className="w-full text-sm">
                  <tbody>
                    <tr>
                      <td className="text-muted-foreground py-1">Type:</td>
                      <td>{selectedCard.type}</td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">Level:</td>
                      <td>{selectedCard.level || "-"}</td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">Specialty:</td>
                      <td>{selectedCard.specialty || "-"}</td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">HP:</td>
                      <td>{selectedCard.hp}</td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">DPR:</td>
                      <td>{selectedCard.dpr}</td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">DPB:</td>
                      <td>{selectedCard.dpb}</td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">Partner:</td>
                      <td>{selectedCard.isPartner ? "Yes" : "No"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div>
                <h4 className="font-semibold mb-2 text-primary">Attacks</h4>
                <table className="w-full text-sm">
                  <tbody>
                    <tr>
                      <td className="text-muted-foreground py-1">Circle:</td>
                      <td>
                        {selectedCard.cAttack || "-"} ({selectedCard.cPow})
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">Triangle:</td>
                      <td>
                        {selectedCard.tAttack || "-"} ({selectedCard.tPow})
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted-foreground py-1">Cross:</td>
                      <td>
                        {selectedCard.xAttack || "-"} ({selectedCard.xPow})
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              </div>
            </div>

            {selectedCard.xEffect && (
              <div className="mt-4">
                <h4 className="font-semibold mb-2 text-primary">X Effect</h4>
                <p className="text-sm bg-muted p-2 rounded">{selectedCard.xEffect}</p>
              </div>
            )}

            {selectedCard.support && (
              <div className="mt-4">
                <h4 className="font-semibold mb-2 text-primary">Support</h4>
                <p className="text-sm bg-muted p-2 rounded">{selectedCard.support}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
