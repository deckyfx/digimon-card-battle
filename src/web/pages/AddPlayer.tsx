import React, { useState, useEffect } from "react";
import { playersApi, cardsApi, type Card } from "../api";
import { navigate } from "../App";

/**
 * Add New Player page
 */
export function AddPlayer() {
  const [name, setName] = useState("");
  const [partnerCards, setPartnerCards] = useState<Card[]>([]);
  const [selectedPartners, setSelectedPartners] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPartnerCards();
  }, []);

  const loadPartnerCards = async () => {
    try {
      const data = await cardsApi.getAll();
      const partners = data.cards.filter((c) => c.isPartner);
      setPartnerCards(partners);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load partner cards");
    } finally {
      setLoading(false);
    }
  };

  const togglePartner = (cardId: string) => {
    if (selectedPartners.includes(cardId)) {
      setSelectedPartners(selectedPartners.filter((id) => id !== cardId));
    } else {
      setSelectedPartners([...selectedPartners, cardId]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await playersApi.create({
        name: name.trim(),
        partnerCardIds: selectedPartners,
      });
      navigate("/players");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create player");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Add New Player</h2>
        <button
          onClick={() => navigate("/players")}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Players
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="bg-destructive/20 text-destructive p-4 rounded-lg">{error}</div>
        )}

        <div>
          <label className="block font-semibold mb-2">Player Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter player name"
            className="w-full px-4 py-2 bg-card border border-border rounded-lg text-foreground"
            disabled={submitting}
          />
        </div>

        <div>
          <label className="block font-semibold mb-2">
            Select Partner Digimon ({selectedPartners.length} selected)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {partnerCards.map((card) => (
              <button
                key={card.number}
                type="button"
                onClick={() => togglePartner(card.number)}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  selectedPartners.includes(card.number)
                    ? "bg-primary/20 border-primary"
                    : "bg-card border-border hover:border-primary/50"
                }`}
                disabled={submitting}
              >
                <div className="font-medium">{card.name}</div>
                <div className="text-sm text-muted-foreground">
                  #{card.number} | {card.specialty}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 bg-primary hover:bg-primary/80 text-white font-bold py-3 rounded-lg disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create Player"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/players")}
            className="px-6 py-3 bg-muted text-foreground rounded-lg"
            disabled={submitting}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
