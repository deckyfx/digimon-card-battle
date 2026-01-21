import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { Eden } from "@react-app/lib/api";
import type { Player } from "@db/schema";

/**
 * Player Tools admin page component
 * Provides admin tools for player management:
 * - Gift all cards to a player
 * - Reset player data
 * - Ban/unban players
 */
function PlayerTools() {
  const navigate = useNavigate();
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Gift All Cards state
  const [giftQuantity, setGiftQuantity] = useState(6);
  const [giftingAll, setGiftingAll] = useState(false);

  // Reset Player state
  const [resetting, setResetting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Ban Player state
  const [banning, setBanning] = useState(false);
  const [unbanning, setUnbanning] = useState(false);
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [banType, setBanType] = useState<"permanent" | "temporary">("permanent");
  const [banDuration, setBanDuration] = useState(7); // days

  // Load players on mount
  useEffect(() => {
    loadPlayers();
  }, []);

  const loadPlayers = async () => {
    try {
      setLoading(true);
      const { data, error } = await Eden.api.players.get();

      if (error || !data?.success) {
        throw new Error(data?.message || "Failed to load players");
      }

      setPlayers(data.data || []);
    } catch (err) {
      console.error("Failed to load players:", err);
      setError(err instanceof Error ? err.message : "Failed to load players");
    } finally {
      setLoading(false);
    }
  };

  const handleGiftAllCards = async () => {
    if (!selectedPlayer) {
      setError("Please select a player");
      return;
    }

    try {
      setGiftingAll(true);
      setError("");
      setSuccess("");

      const { data, error } = await Eden.api.admin.giftallcards.post({
        playerId: selectedPlayer,
        quantity: giftQuantity,
      });

      if (error || !data?.success) {
        throw new Error(data?.message || "Failed to gift all cards");
      }

      setSuccess(data.message);
      if (data.data) {
        console.log("Gift all cards result:", data.data);
      }
    } catch (err) {
      console.error("Failed to gift all cards:", err);
      setError(err instanceof Error ? err.message : "Failed to gift all cards");
    } finally {
      setGiftingAll(false);
    }
  };

  const handleResetPlayer = async () => {
    if (!selectedPlayer) {
      setError("Please select a player");
      return;
    }

    try {
      setResetting(true);
      setError("");
      setSuccess("");
      setShowResetConfirm(false);

      const { data, error } = await Eden.api.admin.resetplayer.post({
        playerId: selectedPlayer,
      });

      if (error || !data?.success) {
        throw new Error(data?.message || "Failed to reset player");
      }

      setSuccess(data.message);
    } catch (err) {
      console.error("Failed to reset player:", err);
      setError(err instanceof Error ? err.message : "Failed to reset player");
    } finally {
      setResetting(false);
    }
  };

  const handleBanPlayer = async () => {
    if (!selectedPlayer) {
      setError("Please select a player");
      return;
    }

    if (!banReason.trim()) {
      setError("Please provide a ban reason");
      return;
    }

    try {
      setBanning(true);
      setError("");
      setSuccess("");
      setShowBanDialog(false);

      let bannedUntil: number | undefined;
      if (banType === "temporary") {
        const now = new Date().getTime() / 1000;
        bannedUntil = now + banDuration * 24 * 60 * 60; // Convert days to seconds
      }

      const { data, error } = await Eden.api.admin.banplayer.post({
        playerId: selectedPlayer,
        reason: banReason,
        bannedUntil,
      });

      if (error || !data?.success) {
        throw new Error(data?.message || "Failed to ban player");
      }

      setSuccess(data.message);
      setBanReason("");
      await loadPlayers(); // Reload to update ban status
    } catch (err) {
      console.error("Failed to ban player:", err);
      setError(err instanceof Error ? err.message : "Failed to ban player");
    } finally {
      setBanning(false);
    }
  };

  const handleUnbanPlayer = async () => {
    if (!selectedPlayer) {
      setError("Please select a player");
      return;
    }

    try {
      setUnbanning(true);
      setError("");
      setSuccess("");

      const { data, error } = await Eden.api.admin.unbanplayer.post({
        playerId: selectedPlayer,
      });

      if (error || !data?.success) {
        throw new Error(data?.message || "Failed to unban player");
      }

      setSuccess(data.message);
      await loadPlayers(); // Reload to update ban status
    } catch (err) {
      console.error("Failed to unban player:", err);
      setError(err instanceof Error ? err.message : "Failed to unban player");
    } finally {
      setUnbanning(false);
    }
  };

  const selectedPlayerData = players.find((p) => p.id === selectedPlayer);

  return (
    <main className="min-h-screen bg-base-100 p-8">
      {/* Theme Switcher */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeSwitcher />
      </div>

      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">
            <i className="fa-solid fa-tools mr-2"></i>
            Player Tools
          </h1>
          <p className="text-lg opacity-70">Admin tools for player management</p>
        </div>

        {/* Status Messages */}
        {error && (
          <div className="alert alert-error mb-6">
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="alert alert-success mb-6">
            <i className="fa-solid fa-circle-check"></i>
            <span>{success}</span>
          </div>
        )}

        {/* Player Selection */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-user-check"></i>
              Select Player
            </h2>
            <select
              className="select select-bordered w-full"
              value={selectedPlayer}
              onChange={(e) => {
                setSelectedPlayer(e.target.value);
                setError("");
                setSuccess("");
              }}
              disabled={loading}
            >
              <option value="">Choose a player...</option>
              {players.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.displayName} ({player.name})
                  {player.isBanned ? " - BANNED" : ""}
                </option>
              ))}
            </select>

            {selectedPlayerData && (
              <div className="mt-4 p-4 bg-base-300 rounded-lg">
                <h3 className="font-semibold mb-2">Player Info:</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>Display Name: {selectedPlayerData.displayName}</div>
                  <div>Username: {selectedPlayerData.name}</div>
                  <div>Win Count: {selectedPlayerData.winCount}</div>
                  <div>Lose Count: {selectedPlayerData.loseCount}</div>
                  <div className="col-span-2">
                    Status:{" "}
                    <span
                      className={
                        selectedPlayerData.isBanned
                          ? "text-error font-semibold"
                          : "text-success"
                      }
                    >
                      {selectedPlayerData.isBanned ? "BANNED" : "Active"}
                    </span>
                  </div>
                  {selectedPlayerData.isBanned && (
                    <>
                      <div className="col-span-2">
                        Reason: {selectedPlayerData.bannedReason}
                      </div>
                      <div className="col-span-2">
                        Banned Until:{" "}
                        {selectedPlayerData.bannedUntil
                          ? (selectedPlayerData.bannedUntil instanceof Date
                              ? selectedPlayerData.bannedUntil
                              : new Date(selectedPlayerData.bannedUntil as any)
                            ).toLocaleDateString()
                          : "Permanent"}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Gift All Cards */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-gift"></i>
              Gift All Cards
            </h2>
            <p className="opacity-70 mb-4">
              Give all master cards to the selected player
            </p>

            <div className="flex gap-4 items-end">
              <div className="form-control flex-1">
                <label className="label">
                  <span className="label-text">Quantity (1-6)</span>
                </label>
                <input
                  type="number"
                  className="input input-bordered"
                  min={1}
                  max={6}
                  value={giftQuantity}
                  onChange={(e) =>
                    setGiftQuantity(Math.min(6, Math.max(1, Number(e.target.value))))
                  }
                  disabled={giftingAll}
                />
              </div>

              <button
                className="btn btn-primary"
                onClick={handleGiftAllCards}
                disabled={!selectedPlayer || giftingAll}
              >
                {giftingAll ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    Gifting...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-gift"></i>
                    Gift All Cards
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Ban Management */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-ban"></i>
              Ban Management
            </h2>
            <p className="opacity-70 mb-4">
              Ban or unban the selected player
            </p>

            <div className="flex gap-4">
              {!selectedPlayerData?.isBanned ? (
                <button
                  className="btn btn-error"
                  onClick={() => setShowBanDialog(true)}
                  disabled={!selectedPlayer || banning}
                >
                  <i className="fa-solid fa-ban"></i>
                  Ban Player
                </button>
              ) : (
                <button
                  className="btn btn-success"
                  onClick={handleUnbanPlayer}
                  disabled={!selectedPlayer || unbanning}
                >
                  {unbanning ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin"></i>
                      Unbanning...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-check"></i>
                      Unban Player
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Reset Player Data */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <h2 className="card-title text-error">
              <i className="fa-solid fa-triangle-exclamation"></i>
              Reset Player Data
            </h2>
            <p className="opacity-70 mb-4">
              Remove all cards, decks, and reset stats for the selected player.
              <strong className="text-error"> This action cannot be undone!</strong>
            </p>

            <button
              className="btn btn-error"
              onClick={() => setShowResetConfirm(true)}
              disabled={!selectedPlayer || resetting}
            >
              <i className="fa-solid fa-trash"></i>
              Reset Player Data
            </button>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex justify-center">
          <button onClick={() => navigate(-1)} className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Admin Dashboard
          </button>
        </div>
      </div>

      {/* Ban Dialog */}
      {showBanDialog && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg mb-4">Ban Player</h3>

            <div className="form-control mb-4">
              <label className="label">
                <span className="label-text">Ban Type</span>
              </label>
              <div className="flex gap-4">
                <label className="label cursor-pointer gap-2">
                  <input
                    type="radio"
                    name="banType"
                    className="radio"
                    checked={banType === "permanent"}
                    onChange={() => setBanType("permanent")}
                  />
                  <span className="label-text">Permanent</span>
                </label>
                <label className="label cursor-pointer gap-2">
                  <input
                    type="radio"
                    name="banType"
                    className="radio"
                    checked={banType === "temporary"}
                    onChange={() => setBanType("temporary")}
                  />
                  <span className="label-text">Temporary</span>
                </label>
              </div>
            </div>

            {banType === "temporary" && (
              <div className="form-control mb-4">
                <label className="label">
                  <span className="label-text">Duration (days)</span>
                </label>
                <input
                  type="number"
                  className="input input-bordered"
                  min={1}
                  value={banDuration}
                  onChange={(e) => setBanDuration(Math.max(1, Number(e.target.value)))}
                />
              </div>
            )}

            <div className="form-control mb-4">
              <label className="label">
                <span className="label-text">Ban Reason</span>
              </label>
              <textarea
                className="textarea textarea-bordered"
                placeholder="Enter reason for ban..."
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                rows={3}
              />
            </div>

            <div className="modal-action">
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setShowBanDialog(false);
                  setBanReason("");
                }}
                disabled={banning}
              >
                Cancel
              </button>
              <button
                className="btn btn-error"
                onClick={handleBanPlayer}
                disabled={banning || !banReason.trim()}
              >
                {banning ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    Banning...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-ban"></i>
                    Confirm Ban
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      {showResetConfirm && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg mb-4 text-error">
              Confirm Reset Player Data
            </h3>
            <p className="mb-4">
              Are you sure you want to reset all data for{" "}
              <strong>{selectedPlayerData?.displayName}</strong>?
            </p>
            <p className="mb-4 text-error">
              This will permanently delete:
            </p>
            <ul className="list-disc list-inside mb-4 text-error">
              <li>All player cards</li>
              <li>All player decks</li>
              <li>Win/lose counts</li>
              <li>Active deck selection</li>
            </ul>
            <p className="font-bold text-error">This action cannot be undone!</p>

            <div className="modal-action">
              <button
                className="btn btn-ghost"
                onClick={() => setShowResetConfirm(false)}
                disabled={resetting}
              >
                Cancel
              </button>
              <button
                className="btn btn-error"
                onClick={handleResetPlayer}
                disabled={resetting}
              >
                {resetting ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    Resetting...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-trash"></i>
                    Confirm Reset
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default PlayerTools;
