import { useState, useEffect } from "react";
import { ToastType, type ToastType as ToastTypeType } from "@src/types/ui";
import { useNavigate } from "react-router-dom";
import { Eden } from "@react-app/lib/api";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";
import type { Player } from "@db/schema";
import { getPartnerArmors } from "@constants/PartnerConfig";
import { tryEdenApi } from "@utils/tryEdenApi";
import { CardLevel } from "@src/types";

/**
 * Manage Partners page - Admin tool to register and manage player partners
 */
function ManagePartners() {
  const navigate = useNavigate();
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string>("");
  const [partners, setPartners] = useState<PlayerPartnerWithDetails[]>([]);
  const [availablePartners, setAvailablePartners] = useState<any[]>([]);
  const [armorCards, setArmorCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: ToastTypeType;
    text: string;
  } | null>(null);

  // Registration state
  const [selectedCard, setSelectedCard] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [registering, setRegistering] = useState(false);

  // Experience state
  const [expAmount, setExpAmount] = useState(100);
  const [addingExp, setAddingExp] = useState<string | null>(null);

  // Armor state
  const [updatingArmor, setUpdatingArmor] = useState<string | null>(null);
  const [registeringArmor, setRegisteringArmor] = useState<string | null>(null);
  const [selectedArmorToRegister, setSelectedArmorToRegister] = useState<{
    [partnerId: string]: string;
  }>({});

  // Corrections state
  const [editingCorrections, setEditingCorrections] = useState<string | null>(
    null,
  );
  const [corrections, setCorrections] = useState<{
    [partnerId: string]: {
      hpCorrection: number;
      circlePowerCorrection: number;
      trianglePowerCorrection: number;
      crossPowerCorrection: number;
      dpBonusCorrection: number;
    };
  }>({});

  // Overrides state
  const [editingOverrides, setEditingOverrides] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<{
    [partnerId: string]: {
      crossEffectOverride: string | null;
      crossEffectSpeedOverride: number | null;
      supportEffectOverride: string | null;
      supportEffectSpeedOverride: number | null;
    };
  }>({});

  useEffect(() => {
    loadPlayers();
    loadArmorCards();
  }, []);

  useEffect(() => {
    if (selectedPlayer) {
      loadPlayerPartners();
      loadAvailablePartners();
    }
  }, [selectedPlayer]);

  // Initialize corrections and overrides when partners load
  useEffect(() => {
    const newCorrections: typeof corrections = {};
    const newOverrides: typeof overrides = {};

    partners.forEach((partner) => {
      newCorrections[partner.id] = {
        hpCorrection: partner.hpCorrection || 0,
        circlePowerCorrection: partner.circlePowerCorrection || 0,
        trianglePowerCorrection: partner.trianglePowerCorrection || 0,
        crossPowerCorrection: partner.crossPowerCorrection || 0,
        dpBonusCorrection: partner.dpBonusCorrection || 0,
      };
      newOverrides[partner.id] = {
        crossEffectOverride: partner.crossEffectOverride ?? null,
        crossEffectSpeedOverride: partner.crossEffectSpeedOverride ?? null,
        supportEffectOverride: partner.supportEffectOverride ?? null,
        supportEffectSpeedOverride: partner.supportEffectSpeedOverride ?? null,
      };
    });

    setCorrections(newCorrections);
    setOverrides(newOverrides);
  }, [partners]);

  const loadPlayers = async () => {
    const [data, error] = await tryEdenApi(() => Eden.api.players.get());

    if (error) {
      console.error("Failed to load players:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data?.data) {
      const uniquePlayers = Array.from(
        new Map(data.data.map((p: Player) => [p.id, p])).values(),
      ) as Player[];
      setPlayers(uniquePlayers);
    }
  };

  const loadPlayerPartners = async () => {
    if (!selectedPlayer) return;

    setLoading(true);
    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners.player({ playerId: selectedPlayer }).get(),
    );
    setLoading(false);

    if (error) {
      console.error("Failed to load partners:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data?.data) {
      setPartners(data.data);
    }
  };

  const loadAvailablePartners = async () => {
    if (!selectedPlayer) return;

    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners.available({ playerId: selectedPlayer }).get(),
    );

    if (error) {
      console.error("Failed to load available partners:", error);
      return;
    }

    if (data?.data) {
      setAvailablePartners(data.data);
    }
  };

  const loadArmorCards = async () => {
    // Only fetch level "A" (Armor) digimon cards
    const [data, error] = await tryEdenApi(() =>
      Eden.api["master-cards"].get({
        query: {
          rank: CardLevel.A,
          limit: 100,
        },
      }),
    );

    if (error) {
      console.error("Failed to load armor digimon cards:", error);
      return;
    }

    if (data?.data) {
      setArmorCards(data.data);
    }
  };

  const handleRegisterPartner = async () => {
    if (!selectedPlayer || !selectedCard) {
      setMessage({
        type: ToastType.Error,
        text: "Please select a player and partner card",
      });
      return;
    }

    setRegistering(true);
    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners.post({
        playerId: selectedPlayer,
        cardId: selectedCard,
        slotIndex: selectedSlot,
      }),
    );
    setRegistering(false);

    if (error) {
      console.error("Failed to register partner:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: "Partner registered successfully!",
      });
      setSelectedCard("");
      loadPlayerPartners();
      loadAvailablePartners();
    }
  };

  const handleDeletePartner = async (partnerId: string) => {
    if (!confirm("Are you sure you want to delete this partner?")) return;

    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners({ id: partnerId }).delete(),
    );

    if (error) {
      console.error("Failed to delete partner:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: "Partner deleted successfully!",
      });
      loadPlayerPartners();
      loadAvailablePartners();
    }
  };

  const handleAddExp = async (partnerId: string) => {
    setAddingExp(partnerId);
    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners({ id: partnerId }).exp.post({
        amount: expAmount,
      }),
    );
    setAddingExp(null);

    if (error) {
      console.error("Failed to add experience:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: data.message || "Experience added!",
      });
      loadPlayerPartners();
    }
  };

  const handleSetActiveArmor = async (
    partnerId: string,
    armorId: string | null,
  ) => {
    setUpdatingArmor(partnerId);
    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners({ id: partnerId }).armor.patch({
        armorId,
      }),
    );
    setUpdatingArmor(null);

    if (error) {
      console.error("Failed to update armor:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: armorId
          ? "Armor equipped successfully!"
          : "Armor removed successfully!",
      });
      loadPlayerPartners();
    }
  };

  const handleRegisterArmor = async (partnerId: string) => {
    const armorId = selectedArmorToRegister[partnerId];
    if (!armorId) {
      setMessage({
        type: ToastType.Error,
        text: "Please select an armor to register",
      });
      return;
    }

    setRegisteringArmor(partnerId);
    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners({ id: partnerId })["register-armor"].post({
        armorId,
      }),
    );
    setRegisteringArmor(null);

    if (error) {
      console.error("Failed to register armor:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: "Armor registered successfully!",
      });
      setSelectedArmorToRegister((prev) => ({ ...prev, [partnerId]: "" }));
      loadPlayerPartners();
    }
  };

  const handleUpdateCorrections = async (partnerId: string) => {
    const [data, error] = await tryEdenApi(() =>
      Eden.api
        .partners({ id: partnerId })
        .corrections.patch(corrections[partnerId] || {}),
    );

    if (error) {
      console.error("Failed to update corrections:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: "Stat corrections updated successfully!",
      });
      setEditingCorrections(null);
      loadPlayerPartners();
    }
  };

  const handleUpdateOverrides = async (partnerId: string) => {
    const overrideData = overrides[partnerId];
    if (!overrideData) {
      setMessage({
        type: ToastType.Error,
        text: "No override data available",
      });
      return;
    }

    const [data, error] = await tryEdenApi(() =>
      Eden.api.partners({ id: partnerId }).overrides.patch({
        crossEffectOverride: overrideData.crossEffectOverride ?? null,
        crossEffectSpeedOverride: overrideData.crossEffectSpeedOverride ?? null,
        supportEffectOverride: overrideData.supportEffectOverride ?? null,
        supportEffectSpeedOverride: overrideData.supportEffectSpeedOverride ?? null,
      }),
    );

    if (error) {
      console.error("Failed to update overrides:", error);
      setMessage({
        type: ToastType.Error,
        text: error.message,
      });
      return;
    }

    if (data) {
      setMessage({
        type: ToastType.Success,
        text: "Effect overrides updated successfully!",
      });
      setEditingOverrides(null);
      loadPlayerPartners();
    }
  };

  return (
    <main className="min-h-screen bg-base-100 p-8">
      {/* Theme Switcher */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeSwitcher />
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold mb-2">
                <i className="fa-solid fa-paw mr-2"></i>
                Partner Management
              </h1>
              <p className="text-lg opacity-70">
                Register and manage player partners
              </p>
            </div>
            <button onClick={() => navigate(-1)} className="btn btn-ghost">
              <i className="fa-solid fa-arrow-left mr-2"></i>
              Back
            </button>
          </div>
        </div>

        {/* Message Alert */}
        {message && (
          <div
            className={`alert ${message.type === "success" ? "alert-success" : "alert-error"} mb-6`}
          >
            <span>{message.text}</span>
            <button
              onClick={() => setMessage(null)}
              className="btn btn-sm btn-ghost"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )}

        {/* Player Selection */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-user mr-2"></i>
              Select Player
            </h2>
            <select
              value={selectedPlayer}
              onChange={(e) => setSelectedPlayer(e.target.value)}
              className="select select-bordered w-full"
            >
              <option value="">Choose a player...</option>
              {players.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.displayName} ({player.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedPlayer && (
          <>
            {/* Current Partners */}
            <div className="card bg-base-200 shadow-xl mb-6">
              <div className="card-body">
                <h2 className="card-title mb-4">
                  <i className="fa-solid fa-list mr-2"></i>
                  Current Partners ({partners.length}/3)
                </h2>

                {loading ? (
                  <div className="flex justify-center py-8">
                    <span className="loading loading-spinner loading-lg"></span>
                  </div>
                ) : partners.length === 0 ? (
                  <div className="text-center py-8 opacity-70">
                    <i className="fa-solid fa-inbox text-4xl mb-2"></i>
                    <p>No partners registered yet</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {partners.map((partner) => (
                      <div key={partner.id} className="card bg-base-300 shadow">
                        <div className="card-body p-4">
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <h3 className="font-bold text-lg">
                                {partner.baseCard?.name || "Unknown"}
                              </h3>
                              <div className="badge badge-primary badge-sm">
                                Slot {partner.slotIndex + 1}
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeletePartner(partner.id)}
                              className="btn btn-error btn-xs"
                            >
                              <i className="fa-solid fa-trash"></i>
                            </button>
                          </div>

                          {/* Stats */}
                          <div className="text-sm space-y-1">
                            <div className="flex justify-between">
                              <span className="opacity-70">Level:</span>
                              <span className="font-semibold">
                                {partner.level}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="opacity-70">EXP:</span>
                              <span className="font-semibold">
                                {partner.exp}/{partner.nextLevel}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="opacity-70">HP:</span>
                              <span className="font-semibold">
                                {partner.calculatedStats.hp}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="opacity-70">DPR/DPB:</span>
                              <span className="font-semibold">
                                {partner.calculatedStats.dpr}/
                                {partner.calculatedStats.dpb}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="opacity-70">Powers:</span>
                              <span className="font-semibold">
                                C:{partner.calculatedStats.cPow} T:
                                {partner.calculatedStats.tPow} X:
                                {partner.calculatedStats.xPow}
                              </span>
                            </div>
                            {partner.activeArmor && (
                              <div className="flex justify-between">
                                <span className="opacity-70">Armor:</span>
                                <span className="font-semibold">
                                  {partner.armorCard?.name || "Unknown"}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Armor Management */}
                          {partner.unlockedArmorCards.length > 0 && (
                            <>
                              <div className="divider my-2">
                                Armor Digivolution
                              </div>
                              <div className="form-control">
                                <label className="label">
                                  <span className="label-text font-semibold">
                                    Active Armor
                                  </span>
                                </label>
                                <select
                                  value={partner.activeArmor || ""}
                                  onChange={(e) =>
                                    handleSetActiveArmor(
                                      partner.id,
                                      e.target.value || null,
                                    )
                                  }
                                  disabled={updatingArmor === partner.id}
                                  className="select select-sm select-bordered w-full"
                                >
                                  <option value="">Base Form (No Armor)</option>
                                  {partner.unlockedArmorCards.map((armor) => (
                                    <option
                                      key={armor.number}
                                      value={armor.number}
                                    >
                                      {armor.name}
                                    </option>
                                  ))}
                                </select>
                                {updatingArmor === partner.id && (
                                  <label className="label">
                                    <span className="label-text-alt">
                                      <span className="loading loading-spinner loading-xs mr-1"></span>
                                      Updating...
                                    </span>
                                  </label>
                                )}
                              </div>
                            </>
                          )}

                          {/* Armor Registration */}
                          <div className="divider my-2">Register Armor</div>
                          <div className="form-control">
                            <label className="label">
                              <span className="label-text font-semibold">
                                Unlock New Armor (
                                {partner.unlockedArmors.length}/3)
                              </span>
                            </label>
                            <div className="flex gap-2">
                              <select
                                value={
                                  selectedArmorToRegister[partner.id] || ""
                                }
                                onChange={(e) =>
                                  setSelectedArmorToRegister((prev) => ({
                                    ...prev,
                                    [partner.id]: e.target.value,
                                  }))
                                }
                                disabled={
                                  registeringArmor === partner.id ||
                                  partner.unlockedArmors.length >= 3
                                }
                                className="select select-sm select-bordered flex-1"
                              >
                                <option value="">Select armor...</option>
                                {(() => {
                                  const validArmors = getPartnerArmors(
                                    partner.cardId,
                                  );
                                  return armorCards
                                    .filter(
                                      (card) =>
                                        validArmors.includes(card.number) &&
                                        !partner.unlockedArmors.includes(
                                          card.number,
                                        ),
                                    )
                                    .map((armor) => (
                                      <option
                                        key={armor.number}
                                        value={armor.number}
                                      >
                                        {armor.name} (#{armor.number})
                                      </option>
                                    ));
                                })()}
                              </select>
                              <button
                                onClick={() => handleRegisterArmor(partner.id)}
                                disabled={
                                  registeringArmor === partner.id ||
                                  !selectedArmorToRegister[partner.id] ||
                                  partner.unlockedArmors.length >= 3
                                }
                                className="btn btn-sm btn-primary"
                              >
                                {registeringArmor === partner.id ? (
                                  <span className="loading loading-spinner loading-xs"></span>
                                ) : (
                                  <>
                                    <i className="fa-solid fa-plus mr-1"></i>
                                    Register
                                  </>
                                )}
                              </button>
                            </div>
                            {partner.unlockedArmors.length >= 3 && (
                              <label className="label">
                                <span className="label-text-alt text-warning">
                                  Maximum armors unlocked
                                </span>
                              </label>
                            )}
                          </div>

                          {/* Stat Corrections */}
                          <div className="divider my-2">Stat Corrections</div>
                          {editingCorrections === partner.id ? (
                            <div className="form-control space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="label py-1">
                                    <span className="label-text-alt">
                                      HP Correction
                                    </span>
                                  </label>
                                  <input
                                    type="number"
                                    value={
                                      corrections[partner.id]?.hpCorrection || 0
                                    }
                                    onChange={(e) =>
                                      setCorrections((prev) => ({
                                        ...prev,
                                        [partner.id]: {
                                          hpCorrection: Number(e.target.value),
                                          circlePowerCorrection:
                                            prev[partner.id]
                                              ?.circlePowerCorrection || 0,
                                          trianglePowerCorrection:
                                            prev[partner.id]
                                              ?.trianglePowerCorrection || 0,
                                          crossPowerCorrection:
                                            prev[partner.id]
                                              ?.crossPowerCorrection || 0,
                                          dpBonusCorrection:
                                            prev[partner.id]
                                              ?.dpBonusCorrection || 0,
                                        },
                                      }))
                                    }
                                    className="input input-xs input-bordered w-full"
                                  />
                                </div>
                                <div>
                                  <label className="label py-1">
                                    <span className="label-text-alt">
                                      Circle Power
                                    </span>
                                  </label>
                                  <input
                                    type="number"
                                    value={
                                      corrections[partner.id]
                                        ?.circlePowerCorrection || 0
                                    }
                                    onChange={(e) =>
                                      setCorrections((prev) => ({
                                        ...prev,
                                        [partner.id]: {
                                          hpCorrection:
                                            prev[partner.id]?.hpCorrection || 0,
                                          circlePowerCorrection: Number(
                                            e.target.value,
                                          ),
                                          trianglePowerCorrection:
                                            prev[partner.id]
                                              ?.trianglePowerCorrection || 0,
                                          crossPowerCorrection:
                                            prev[partner.id]
                                              ?.crossPowerCorrection || 0,
                                          dpBonusCorrection:
                                            prev[partner.id]
                                              ?.dpBonusCorrection || 0,
                                        },
                                      }))
                                    }
                                    className="input input-xs input-bordered w-full"
                                  />
                                </div>
                                <div>
                                  <label className="label py-1">
                                    <span className="label-text-alt">
                                      Triangle Power
                                    </span>
                                  </label>
                                  <input
                                    type="number"
                                    value={
                                      corrections[partner.id]
                                        ?.trianglePowerCorrection || 0
                                    }
                                    onChange={(e) =>
                                      setCorrections((prev) => ({
                                        ...prev,
                                        [partner.id]: {
                                          hpCorrection:
                                            prev[partner.id]?.hpCorrection || 0,
                                          circlePowerCorrection:
                                            prev[partner.id]
                                              ?.circlePowerCorrection || 0,
                                          trianglePowerCorrection: Number(
                                            e.target.value,
                                          ),
                                          crossPowerCorrection:
                                            prev[partner.id]
                                              ?.crossPowerCorrection || 0,
                                          dpBonusCorrection:
                                            prev[partner.id]
                                              ?.dpBonusCorrection || 0,
                                        },
                                      }))
                                    }
                                    className="input input-xs input-bordered w-full"
                                  />
                                </div>
                                <div>
                                  <label className="label py-1">
                                    <span className="label-text-alt">
                                      Cross Power
                                    </span>
                                  </label>
                                  <input
                                    type="number"
                                    value={
                                      corrections[partner.id]
                                        ?.crossPowerCorrection || 0
                                    }
                                    onChange={(e) =>
                                      setCorrections((prev) => ({
                                        ...prev,
                                        [partner.id]: {
                                          hpCorrection:
                                            prev[partner.id]?.hpCorrection || 0,
                                          circlePowerCorrection:
                                            prev[partner.id]
                                              ?.circlePowerCorrection || 0,
                                          trianglePowerCorrection:
                                            prev[partner.id]
                                              ?.trianglePowerCorrection || 0,
                                          crossPowerCorrection: Number(
                                            e.target.value,
                                          ),
                                          dpBonusCorrection:
                                            prev[partner.id]
                                              ?.dpBonusCorrection || 0,
                                        },
                                      }))
                                    }
                                    className="input input-xs input-bordered w-full"
                                  />
                                </div>
                                <div className="col-span-2">
                                  <label className="label py-1">
                                    <span className="label-text-alt">
                                      DP Bonus
                                    </span>
                                  </label>
                                  <input
                                    type="number"
                                    value={
                                      corrections[partner.id]
                                        ?.dpBonusCorrection || 0
                                    }
                                    onChange={(e) =>
                                      setCorrections((prev) => ({
                                        ...prev,
                                        [partner.id]: {
                                          hpCorrection:
                                            prev[partner.id]?.hpCorrection || 0,
                                          circlePowerCorrection:
                                            prev[partner.id]
                                              ?.circlePowerCorrection || 0,
                                          trianglePowerCorrection:
                                            prev[partner.id]
                                              ?.trianglePowerCorrection || 0,
                                          crossPowerCorrection:
                                            prev[partner.id]
                                              ?.crossPowerCorrection || 0,
                                          dpBonusCorrection: Number(
                                            e.target.value,
                                          ),
                                        },
                                      }))
                                    }
                                    className="input input-xs input-bordered w-full"
                                  />
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() =>
                                    handleUpdateCorrections(partner.id)
                                  }
                                  className="btn btn-sm btn-success flex-1"
                                >
                                  <i className="fa-solid fa-check mr-1"></i>
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingCorrections(null)}
                                  className="btn btn-sm btn-ghost flex-1"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setEditingCorrections(partner.id)}
                              className="btn btn-sm btn-outline w-full"
                            >
                              <i className="fa-solid fa-edit mr-1"></i>
                              Edit Stat Corrections
                            </button>
                          )}

                          {/* Effect Overrides */}
                          <div className="divider my-2">Effect Overrides</div>
                          {editingOverrides === partner.id ? (
                            <div className="form-control space-y-2">
                              <div>
                                <label className="label py-1">
                                  <span className="label-text-alt">
                                    Cross Effect
                                  </span>
                                </label>
                                <textarea
                                  value={
                                    overrides[partner.id]
                                      ?.crossEffectOverride ?? ""
                                  }
                                  onChange={(e) =>
                                    setOverrides((prev) => ({
                                      ...prev,
                                      [partner.id]: {
                                        crossEffectOverride:
                                          e.target.value || null,
                                        crossEffectSpeedOverride:
                                          prev[partner.id]
                                            ?.crossEffectSpeedOverride ?? null,
                                        supportEffectOverride:
                                          prev[partner.id]
                                            ?.supportEffectOverride ?? null,
                                        supportEffectSpeedOverride:
                                          prev[partner.id]
                                            ?.supportEffectSpeedOverride ??
                                          null,
                                      },
                                    }))
                                  }
                                  className="textarea textarea-xs textarea-bordered w-full"
                                  rows={2}
                                  placeholder="Leave empty for default"
                                />
                              </div>
                              <div>
                                <label className="label py-1">
                                  <span className="label-text-alt">
                                    Cross Effect Speed
                                  </span>
                                </label>
                                <input
                                  type="number"
                                  value={
                                    overrides[partner.id]
                                      ?.crossEffectSpeedOverride ?? 0
                                  }
                                  onChange={(e) =>
                                    setOverrides((prev) => ({
                                      ...prev,
                                      [partner.id]: {
                                        crossEffectOverride:
                                          prev[partner.id]
                                            ?.crossEffectOverride ?? null,
                                        crossEffectSpeedOverride:
                                          Number(e.target.value) || null,
                                        supportEffectOverride:
                                          prev[partner.id]
                                            ?.supportEffectOverride ?? null,
                                        supportEffectSpeedOverride:
                                          prev[partner.id]
                                            ?.supportEffectSpeedOverride ??
                                          null,
                                      },
                                    }))
                                  }
                                  className="input input-xs input-bordered w-full"
                                />
                              </div>
                              <div>
                                <label className="label py-1">
                                  <span className="label-text-alt">
                                    Support Effect
                                  </span>
                                </label>
                                <textarea
                                  value={
                                    overrides[partner.id]
                                      ?.supportEffectOverride ?? ""
                                  }
                                  onChange={(e) =>
                                    setOverrides((prev) => ({
                                      ...prev,
                                      [partner.id]: {
                                        crossEffectOverride:
                                          prev[partner.id]
                                            ?.crossEffectOverride ?? null,
                                        crossEffectSpeedOverride:
                                          prev[partner.id]
                                            ?.crossEffectSpeedOverride ?? null,
                                        supportEffectOverride:
                                          e.target.value || null,
                                        supportEffectSpeedOverride:
                                          prev[partner.id]
                                            ?.supportEffectSpeedOverride ??
                                          null,
                                      },
                                    }))
                                  }
                                  className="textarea textarea-xs textarea-bordered w-full"
                                  rows={2}
                                  placeholder="Leave empty for default"
                                />
                              </div>
                              <div>
                                <label className="label py-1">
                                  <span className="label-text-alt">
                                    Support Effect Speed
                                  </span>
                                </label>
                                <input
                                  type="number"
                                  value={
                                    overrides[partner.id]
                                      ?.supportEffectSpeedOverride ?? 0
                                  }
                                  onChange={(e) =>
                                    setOverrides((prev) => ({
                                      ...prev,
                                      [partner.id]: {
                                        crossEffectOverride:
                                          prev[partner.id]
                                            ?.crossEffectOverride ?? null,
                                        crossEffectSpeedOverride:
                                          prev[partner.id]
                                            ?.crossEffectSpeedOverride ?? null,
                                        supportEffectOverride:
                                          prev[partner.id]
                                            ?.supportEffectOverride ?? null,
                                        supportEffectSpeedOverride:
                                          Number(e.target.value) || null,
                                      },
                                    }))
                                  }
                                  className="input input-xs input-bordered w-full"
                                />
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() =>
                                    handleUpdateOverrides(partner.id)
                                  }
                                  className="btn btn-sm btn-success flex-1"
                                >
                                  <i className="fa-solid fa-check mr-1"></i>
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingOverrides(null)}
                                  className="btn btn-sm btn-ghost flex-1"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setEditingOverrides(partner.id)}
                              className="btn btn-sm btn-outline w-full"
                            >
                              <i className="fa-solid fa-edit mr-1"></i>
                              Edit Effect Overrides
                            </button>
                          )}

                          {/* Add EXP */}
                          <div className="divider my-2">Experience</div>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              value={expAmount}
                              onChange={(e) =>
                                setExpAmount(Number(e.target.value))
                              }
                              className="input input-sm input-bordered w-20"
                              min="1"
                            />
                            <button
                              onClick={() => handleAddExp(partner.id)}
                              disabled={addingExp === partner.id}
                              className="btn btn-sm btn-primary flex-1"
                            >
                              {addingExp === partner.id ? (
                                <span className="loading loading-spinner loading-xs"></span>
                              ) : (
                                <>
                                  <i className="fa-solid fa-star mr-1"></i>
                                  Add EXP
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Register New Partner */}
            {partners.length < 3 && (
              <div className="card bg-base-200 shadow-xl">
                <div className="card-body">
                  <h2 className="card-title mb-4">
                    <i className="fa-solid fa-plus mr-2"></i>
                    Register New Partner
                  </h2>

                  {availablePartners.length === 0 ? (
                    <div className="text-center py-8 opacity-70">
                      <i className="fa-solid fa-check-circle text-4xl mb-2"></i>
                      <p>All partners have been registered!</p>
                    </div>
                  ) : (
                    <>
                      {/* Partner Selection */}
                      <div className="form-control mb-4">
                        <label className="label">
                          <span className="label-text font-semibold">
                            Select Partner
                          </span>
                        </label>
                        <select
                          value={selectedCard}
                          onChange={(e) => setSelectedCard(e.target.value)}
                          className="select select-bordered w-full"
                        >
                          <option value="">Choose a partner...</option>
                          {availablePartners.map((card) => (
                            <option key={card.number} value={card.number}>
                              {card.name} (#{card.number})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Slot Selection */}
                      <div className="form-control mb-4">
                        <label className="label">
                          <span className="label-text font-semibold">Slot</span>
                        </label>
                        <div className="flex gap-2">
                          {[0, 1, 2].map((slot) => {
                            const isOccupied = partners.some(
                              (p) => p.slotIndex === slot,
                            );
                            return (
                              <button
                                key={slot}
                                onClick={() => setSelectedSlot(slot)}
                                disabled={isOccupied}
                                className={`btn flex-1 ${selectedSlot === slot ? "btn-primary" : "btn-outline"} ${isOccupied ? "btn-disabled" : ""}`}
                              >
                                Slot {slot + 1}
                                {isOccupied && (
                                  <span className="ml-2 text-xs">
                                    (Occupied)
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Register Button */}
                      <button
                        onClick={handleRegisterPartner}
                        disabled={!selectedCard || registering}
                        className="btn btn-primary w-full"
                      >
                        {registering ? (
                          <>
                            <span className="loading loading-spinner loading-sm mr-2"></span>
                            Registering...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-check mr-2"></i>
                            Register Partner
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default ManagePartners;
