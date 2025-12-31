import React, { useState, useEffect } from "react";
import { partnersApi, type PlayerPartner, type Card } from "../api";
import { navigate } from "../App";
import { CardFrame } from "../components/CardFrame";

interface Props {
  playerId: string;
}

/**
 * Partners overview page - Shows all 3 partner slots with photos, level, active armor
 */
export function Partners({ playerId }: Props) {
  const [partners, setPartners] = useState<PlayerPartner[]>([]);
  const [availablePartners, setAvailablePartners] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [registering, setRegistering] = useState<number | null>(null); // slot index being registered
  const [selectedCardId, setSelectedCardId] = useState<string>("");

  useEffect(() => {
    loadData();
  }, [playerId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [partnersData, availableData] = await Promise.all([
        partnersApi.getByPlayer(playerId),
        partnersApi.getAvailable(playerId),
      ]);
      setPartners(partnersData.partners);
      setAvailablePartners(availableData.partners);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const getPartnerInSlot = (slotIndex: number): PlayerPartner | undefined => {
    return partners.find((p) => p.slotIndex === slotIndex);
  };

  const handleRegister = async () => {
    if (registering === null || !selectedCardId) return;

    try {
      await partnersApi.register({
        playerId,
        cardId: selectedCardId,
        slotIndex: registering,
      });
      setRegistering(null);
      setSelectedCardId("");
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register partner");
    }
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Partners</h2>
          <p className="text-muted-foreground">Manage your Partner Digimon</p>
        </div>
        <button
          onClick={() => navigate(`/players/${playerId}`)}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Player
        </button>
      </div>

      {/* Partner Slots */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[0, 1, 2].map((slotIndex) => {
          const partner = getPartnerInSlot(slotIndex);

          if (!partner) {
            // Empty slot
            return (
              <div
                key={slotIndex}
                className="bg-card border-2 border-dashed border-border rounded-lg p-6 text-center"
              >
                <div className="text-4xl mb-4 opacity-30">🔲</div>
                <p className="text-muted-foreground mb-4">Slot {slotIndex + 1} - Empty</p>
                {availablePartners.length > 0 ? (
                  <button
                    onClick={() => setRegistering(slotIndex)}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                  >
                    Register Partner
                  </button>
                ) : (
                  <p className="text-xs text-muted-foreground">No partners available</p>
                )}
              </div>
            );
          }

          // Filled slot
          const displayCard = partner.armorCard || partner.baseCard;

          return (
            <div
              key={slotIndex}
              className="bg-card border border-border rounded-lg overflow-hidden cursor-pointer hover:border-primary transition-colors"
              onClick={() => navigate(`/players/${playerId}/partners/${partner.id}`)}
            >
              {/* Card Image */}
              <div className="aspect-[3/4] relative">
                {displayCard ? (
                  <CardFrame card={displayCard} size="xl" className="w-full h-full rounded-none" />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center text-6xl">
                    🦎
                  </div>
                )}

                {/* Armor Badge */}
                {partner.armorCard && (
                  <div className="absolute top-2 right-2 px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded-full">
                    Armor
                  </div>
                )}

                {/* Level Badge */}
                <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/70 text-white text-sm rounded">
                  Lv. {partner.level}
                </div>
              </div>

              {/* Partner Info */}
              <div className="p-4">
                <h3 className="font-bold text-lg">
                  {partner.armorCard?.name || partner.baseCard?.name || "Unknown"}
                </h3>
                <p className="text-sm text-muted-foreground mb-2">
                  {partner.baseCard?.name}
                  {partner.armorCard && ` → ${partner.armorCard.name}`}
                </p>

                {/* Exp Bar */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>EXP</span>
                    <span>{partner.exp} / {partner.expToNextLevel}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary"
                      style={{
                        width: `${(partner.exp / (partner.expToNextLevel || 100)) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Stats Preview */}
                <div className="grid grid-cols-4 gap-1 text-xs text-center">
                  <div className="bg-muted rounded p-1">
                    <div className="text-muted-foreground">HP</div>
                    <div className="font-medium">{partner.hp}</div>
                  </div>
                  <div className="bg-muted rounded p-1">
                    <div className="text-muted-foreground">C</div>
                    <div className="font-medium">{partner.cPow}</div>
                  </div>
                  <div className="bg-muted rounded p-1">
                    <div className="text-muted-foreground">T</div>
                    <div className="font-medium">{partner.tPow}</div>
                  </div>
                  <div className="bg-muted rounded p-1">
                    <div className="text-muted-foreground">X</div>
                    <div className="font-medium">{partner.xPow}</div>
                  </div>
                </div>

                {/* Click hint */}
                <p className="text-xs text-muted-foreground text-center mt-3">
                  Click to view details
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Registration Modal */}
      {registering !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card border border-border rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">Register Partner - Slot {registering + 1}</h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {availablePartners.map((card) => (
                  <button
                    key={card.number}
                    onClick={() => setSelectedCardId(card.number)}
                    className={`p-3 border rounded-lg text-left transition-colors ${
                      selectedCardId === card.number
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="aspect-square mb-2">
                      <CardFrame card={card} size="lg" className="w-full h-full" />
                    </div>
                    <div className="font-medium text-sm">{card.name}</div>
                    <div className="text-xs text-muted-foreground">#{card.number}</div>
                  </button>
                ))}
              </div>

              {availablePartners.length === 0 && (
                <p className="text-center text-muted-foreground">
                  All partners have been registered.
                </p>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setRegistering(null);
                  setSelectedCardId("");
                }}
                className="flex-1 px-4 py-2 border border-border rounded-lg hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleRegister}
                disabled={!selectedCardId}
                className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
              >
                Register
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
