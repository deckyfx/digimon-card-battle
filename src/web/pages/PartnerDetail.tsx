import React, { useState, useEffect } from "react";
import { partnersApi, type PlayerPartner, type Card } from "../api";
import { navigate } from "../App";
import { CardFrame } from "../components/CardFrame";

interface Props {
  playerId: string;
  partnerId: string;
}

/**
 * Partner Detail page - View and manage individual partner
 * - Select active armor
 * - Debug: Add EXP
 * - DigiParts section (future)
 */
export function PartnerDetail({ playerId, partnerId }: Props) {
  const [partner, setPartner] = useState<PlayerPartner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expAmount, setExpAmount] = useState(100);
  const [addingExp, setAddingExp] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    loadPartner();
  }, [partnerId]);

  const loadPartner = async () => {
    try {
      setLoading(true);
      const data = await partnersApi.getById(partnerId);
      setPartner(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load partner");
    } finally {
      setLoading(false);
    }
  };

  const handleSetArmor = async (armorId: string | null) => {
    if (!partner) return;
    try {
      await partnersApi.setArmor(partner.id, armorId);
      setMessage(armorId ? "Armor Digivolved!" : "Reverted to base form");
      loadPartner();
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set armor");
    }
  };

  const handleAddExp = async () => {
    if (!partner) return;
    try {
      setAddingExp(true);
      const result = await partnersApi.addExp(partner.id, expAmount);
      if (result.levelsGained > 0) {
        setMessage(`Level Up! +${result.levelsGained} levels`);
      } else {
        setMessage(`+${expAmount} EXP`);
      }
      loadPartner();
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add exp");
    } finally {
      setAddingExp(false);
    }
  };

  const handleRemove = async () => {
    if (!partner) return;
    if (!confirm("Remove this partner? This cannot be undone.")) return;
    try {
      await partnersApi.remove(partner.id);
      navigate(`/players/${playerId}/partners`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove partner");
    }
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;
  if (!partner) return <div className="text-center py-8">Partner not found</div>;

  const displayCard = partner.armorCard || partner.baseCard;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">{displayCard?.name || "Unknown"}</h2>
          <p className="text-muted-foreground">
            {partner.baseCard?.name} • Lv. {partner.level}
          </p>
        </div>
        <button
          onClick={() => navigate(`/players/${playerId}/partners`)}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Partners
        </button>
      </div>

      {/* Message Toast */}
      {message && (
        <div className="mb-4 p-3 bg-primary/20 text-primary rounded-lg text-center animate-pulse">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Card Display */}
        <div>
          {/* Current Form Card */}
          <div className="relative">
            {displayCard && (
              <CardFrame
                card={displayCard}
                size="xl"
                className="w-full h-auto aspect-[3/4]"
              />
            )}
            {!displayCard && (
              <div className="aspect-[3/4] bg-muted rounded-lg flex items-center justify-center text-8xl">
                🦎
              </div>
            )}

            {partner.armorCard && (
              <div className="absolute top-3 right-3 px-3 py-1 bg-secondary text-secondary-foreground rounded-full">
                Armor Form
              </div>
            )}

            <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/70 text-white rounded">
              Lv. {partner.level}
            </div>
          </div>

          {/* EXP Bar */}
          <div className="mt-4 p-4 bg-card border border-border rounded-lg">
            <div className="flex justify-between text-sm mb-2">
              <span>Experience</span>
              <span>{partner.exp} / {partner.expToNextLevel}</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${(partner.exp / (partner.expToNextLevel || 100)) * 100}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Right: Stats & Controls */}
        <div className="space-y-6">
          {/* Stats */}
          <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="font-bold mb-3">Combat Stats</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted rounded p-3">
                <div className="text-xs text-muted-foreground">HP</div>
                <div className="text-xl font-bold text-primary">{partner.hp}</div>
              </div>
              <div className="bg-muted rounded p-3">
                <div className="text-xs text-muted-foreground">DPR</div>
                <div className="text-xl font-bold">{partner.dpr}</div>
              </div>
              <div className="bg-muted rounded p-3">
                <div className="text-xs text-muted-foreground">DPB</div>
                <div className="text-xl font-bold">{partner.dpb}</div>
              </div>
              <div className="bg-muted rounded p-3">
                <div className="text-xs text-muted-foreground">Level</div>
                <div className="text-xl font-bold text-secondary">{partner.level}</div>
              </div>
            </div>

            <h4 className="font-medium mt-4 mb-2">Attack Powers</h4>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-muted rounded p-2">
                <div className="text-xs text-muted-foreground">Circle</div>
                <div className="font-bold">{partner.cPow}</div>
              </div>
              <div className="bg-muted rounded p-2">
                <div className="text-xs text-muted-foreground">Triangle</div>
                <div className="font-bold">{partner.tPow}</div>
              </div>
              <div className="bg-muted rounded p-2">
                <div className="text-xs text-muted-foreground">Cross</div>
                <div className="font-bold">{partner.xPow}</div>
              </div>
            </div>
          </div>

          {/* Armor Selection */}
          <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="font-bold mb-3">Armor Digivolve</h3>

            {/* Base Form Option */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleSetArmor(null)}
                className={`p-3 border rounded-lg transition-colors ${
                  !partner.activeArmorId
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <div className="aspect-square mb-2">
                  {partner.baseCard ? (
                    <CardFrame card={partner.baseCard} size="lg" className="w-full h-full" />
                  ) : (
                    <div className="w-full h-full bg-muted rounded flex items-center justify-center text-2xl">
                      🦎
                    </div>
                  )}
                </div>
                <div className="font-medium text-sm">{partner.baseCard?.name}</div>
                <div className="text-xs text-muted-foreground">Base Form</div>
              </button>

              {/* Armor Options */}
              {partner.availableArmorCards?.map((armor) => (
                <button
                  key={armor.number}
                  onClick={() => handleSetArmor(armor.number)}
                  className={`p-3 border rounded-lg transition-colors ${
                    partner.activeArmorId === armor.number
                      ? "border-secondary bg-secondary/10"
                      : "border-border hover:border-secondary/50"
                  }`}
                >
                  <div className="aspect-square mb-2">
                    <CardFrame card={armor} size="lg" className="w-full h-full" />
                  </div>
                  <div className="font-medium text-sm">{armor.name}</div>
                  <div className="text-xs text-muted-foreground">#{armor.number}</div>
                </button>
              ))}
            </div>
          </div>

          {/* DigiParts Section (Future) */}
          <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="font-bold mb-3">DigiParts</h3>
            <div className="text-center py-6 text-muted-foreground">
              <div className="text-3xl mb-2">🔧</div>
              <p>DigiParts customization coming soon!</p>
              <p className="text-xs mt-1">Modify X-Effect, Support, and more...</p>
            </div>
          </div>

          {/* Debug Section */}
          <div className="bg-card border border-border rounded-lg p-4">
            <h3 className="font-bold mb-3 text-yellow-500">🔧 Debug Tools</h3>

            <div className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground">Add Experience</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="number"
                    value={expAmount}
                    onChange={(e) => setExpAmount(Number(e.target.value))}
                    min={1}
                    className="flex-1 px-3 py-2 bg-muted border border-border rounded"
                  />
                  <button
                    onClick={handleAddExp}
                    disabled={addingExp}
                    className="px-4 py-2 bg-yellow-500 text-black rounded hover:bg-yellow-400 disabled:opacity-50"
                  >
                    {addingExp ? "..." : "+EXP"}
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setExpAmount(100);
                    handleAddExp();
                  }}
                  className="flex-1 px-3 py-2 bg-muted border border-border rounded text-sm hover:bg-muted/80"
                >
                  +100
                </button>
                <button
                  onClick={() => {
                    setExpAmount(500);
                    handleAddExp();
                  }}
                  className="flex-1 px-3 py-2 bg-muted border border-border rounded text-sm hover:bg-muted/80"
                >
                  +500
                </button>
                <button
                  onClick={() => {
                    setExpAmount(1000);
                    handleAddExp();
                  }}
                  className="flex-1 px-3 py-2 bg-muted border border-border rounded text-sm hover:bg-muted/80"
                >
                  +1000
                </button>
              </div>
            </div>
          </div>

          {/* Remove Partner */}
          <button
            onClick={handleRemove}
            className="w-full px-4 py-2 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg hover:bg-destructive/20"
          >
            Remove Partner
          </button>
        </div>
      </div>
    </div>
  );
}
