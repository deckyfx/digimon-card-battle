import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";

/**
 * View Partners page - Player interface to view and manage their partners
 */
function ViewPartners() {
  const navigate = useNavigate();
  const player = usePlayer();
  const [partners, setPartners] = useState<PlayerPartnerWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingArmor, setUpdatingArmor] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (player) {
      loadPartners();
    }
  }, [player]);

  const loadPartners = async () => {
    if (!player) return;

    try {
      setLoading(true);
      const res = await Eden.api.partners.player({ playerId: player.id }).get();

      if (res.data?.success && res.data.data) {
        setPartners(res.data.data);
      }
    } catch (err) {
      console.error("Failed to load partners:", err);
      setMessage({
        type: "error",
        text: "Failed to load partners",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSetActiveArmor = async (partnerId: string, armorId: string | null) => {
    try {
      setUpdatingArmor(partnerId);
      const res = await Eden.api.partners({ id: partnerId }).armor.patch({
        armorId,
      });

      if (res.data?.success) {
        setMessage({
          type: "success",
          text: armorId ? "Armor equipped successfully!" : "Armor removed successfully!",
        });
        loadPartners();
      } else {
        setMessage({
          type: "error",
          text: res.data?.message || "Failed to update armor",
        });
      }
    } catch (err: any) {
      console.error("Failed to update armor:", err);
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to update armor",
      });
    } finally {
      setUpdatingArmor(null);
    }
  };

  const getProgressPercentage = (exp: number, nextLevel: number) => {
    return (exp / nextLevel) * 100;
  };

  if (!player) {
    return null;
  }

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
                My Partners
              </h1>
              <p className="text-lg opacity-70">
                Manage your partner Digimon and their armor digivolutions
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
            <button onClick={() => setMessage(null)} className="btn btn-sm btn-ghost">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )}

        {/* Partners Display */}
        {loading ? (
          <div className="flex justify-center py-12">
            <span className="loading loading-spinner loading-lg"></span>
          </div>
        ) : partners.length === 0 ? (
          <div className="card bg-base-200 shadow-xl">
            <div className="card-body text-center py-12">
              <i className="fa-solid fa-inbox text-6xl mb-4 opacity-50"></i>
              <h2 className="text-2xl font-bold mb-2">No Partners Yet</h2>
              <p className="opacity-70">
                You don't have any partners registered. Complete quests or visit the admin to
                register partners!
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {partners.map((partner) => (
              <div key={partner.id} className="card bg-base-200 shadow-xl">
                <div className="card-body">
                  {/* Partner Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h2 className="card-title text-2xl mb-1">
                        {partner.baseCard?.name || "Unknown"}
                      </h2>
                      <div className="flex gap-2">
                        <div className="badge badge-primary">Slot {partner.slotIndex + 1}</div>
                        <div className="badge badge-secondary">Level {partner.level}</div>
                      </div>
                    </div>
                  </div>

                  {/* Partner Image */}
                  {partner.baseCard && (
                    <div className="flex justify-center mb-4">
                      <img
                        src={partner.baseCard.imgSrc}
                        alt={partner.baseCard.name}
                        className="h-48 object-contain rounded-lg"
                      />
                    </div>
                  )}

                  {/* EXP Progress */}
                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="opacity-70">Experience</span>
                      <span className="font-semibold">
                        {partner.exp}/{partner.nextLevel}
                      </span>
                    </div>
                    <progress
                      className="progress progress-primary w-full"
                      value={partner.exp}
                      max={partner.nextLevel}
                    ></progress>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <div className="bg-base-300 p-3 rounded">
                      <div className="text-xs opacity-70 mb-1">HP</div>
                      <div className="text-xl font-bold">{partner.calculatedStats.hp}</div>
                    </div>
                    <div className="bg-base-300 p-3 rounded">
                      <div className="text-xs opacity-70 mb-1">DPR/DPB</div>
                      <div className="text-xl font-bold">
                        {partner.calculatedStats.dpr}/{partner.calculatedStats.dpb}
                      </div>
                    </div>
                    <div className="bg-base-300 p-3 rounded">
                      <div className="text-xs opacity-70 mb-1">Circle Power</div>
                      <div className="text-xl font-bold">{partner.calculatedStats.cPow}</div>
                    </div>
                    <div className="bg-base-300 p-3 rounded">
                      <div className="text-xs opacity-70 mb-1">Triangle Power</div>
                      <div className="text-xl font-bold">{partner.calculatedStats.tPow}</div>
                    </div>
                    <div className="bg-base-300 p-3 rounded col-span-2">
                      <div className="text-xs opacity-70 mb-1">X Power</div>
                      <div className="text-xl font-bold">{partner.calculatedStats.xPow}</div>
                    </div>
                  </div>

                  {/* Active Armor */}
                  {partner.activeArmor && partner.armorCard && (
                    <div className="alert alert-info mb-4">
                      <div className="flex items-center gap-2">
                        <i className="fa-solid fa-shield"></i>
                        <div>
                          <div className="text-xs opacity-70">Active Armor</div>
                          <div className="font-bold">{partner.armorCard.name}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Armor Selection */}
                  {partner.unlockedArmorCards.length > 0 && (
                    <>
                      <div className="divider">Armor Digivolution</div>
                      <div className="form-control">
                        <label className="label">
                          <span className="label-text font-semibold">Select Armor</span>
                        </label>
                        <select
                          value={partner.activeArmor || ""}
                          onChange={(e) =>
                            handleSetActiveArmor(partner.id, e.target.value || null)
                          }
                          disabled={updatingArmor === partner.id}
                          className="select select-bordered w-full"
                        >
                          <option value="">Base Form (No Armor)</option>
                          {partner.unlockedArmorCards.map((armor) => (
                            <option key={armor.number} value={armor.number}>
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

                      {/* Armor Preview */}
                      <div className="grid grid-cols-3 gap-4 mt-4">
                        {partner.unlockedArmorCards.map((armor) => (
                          <button
                            key={armor.number}
                            onClick={() => handleSetActiveArmor(partner.id, armor.number)}
                            disabled={updatingArmor === partner.id}
                            className={`btn p-1 aspect-square h-24 ${partner.activeArmor === armor.number ? "btn-primary" : "btn-outline"}`}
                            title={armor.name}
                          >
                            <img
                              src={armor.imgSrc}
                              alt={armor.name}
                              className="w-full h-full object-contain"
                            />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default ViewPartners;
