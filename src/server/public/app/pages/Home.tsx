import { useState } from "react";
import { Link } from "react-router-dom";
import { useUser, usePlayer, useIsAdmin, useAuthStore } from "@react-app/store/authStore";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { Eden } from "@react-app/lib/api";

/**
 * Home page component
 * Main game landing page
 */
function Home() {
  const user = useUser();
  const player = usePlayer();
  const isAdmin = useIsAdmin();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(player?.displayName || "");
  const [saving, setSaving] = useState(false);

  if (!user) {
    return null; // Should never happen due to Suspense
  }

  const handleSaveDisplayName = async () => {
    if (!player) return;

    setSaving(true);
    try {
      const { data, error } = await Eden.api.players({ id: player.id }).put({
        displayName,
      });

      if (error) {
        alert("Failed to update display name");
        return;
      }

      if (data?.success && data.data) {
        // Update Zustand store with new player data
        useAuthStore.getState().setAuth(user, data.data);
        setIsEditing(false);
      } else {
        alert(data?.message || "Failed to update display name");
      }
    } catch (err) {
      alert("Failed to update display name");
    } finally {
      setSaving(false);
    }
  };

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
            <i className="fa-solid fa-gamepad mr-2"></i>
            Digimon Card Battle
          </h1>
          <p className="text-lg opacity-70">Welcome back, {user.username}!</p>
        </div>

        {/* Profile Card */}
        {player && (
          <div className="card bg-base-200 shadow-xl mb-6">
            <div className="card-body">
              <h2 className="card-title text-2xl mb-4">
                <i className="fa-solid fa-user mr-2"></i>
                Your Profile
              </h2>

              {/* Display Name Editor */}
              <div className="form-control mb-4">
                <label className="label">
                  <span className="label-text font-semibold">Display Name</span>
                </label>
                {isEditing ? (
                  <div className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="input input-bordered flex-1 max-w-xs"
                      disabled={saving}
                    />
                    <button
                      onClick={handleSaveDisplayName}
                      disabled={saving}
                      className="btn btn-primary btn-sm"
                    >
                      {saving ? (
                        <>
                          <i className="fa-solid fa-spinner fa-spin mr-1"></i>
                          Saving...
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-check mr-1"></i>
                          Save
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setIsEditing(false);
                        setDisplayName(player.displayName);
                      }}
                      disabled={saving}
                      className="btn btn-ghost btn-sm"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2 items-center">
                    <span className="text-xl font-semibold">{player.displayName}</span>
                    <button onClick={() => setIsEditing(true)} className="btn btn-ghost btn-sm">
                      <i className="fa-solid fa-pen-to-square mr-1"></i>
                      Edit
                    </button>
                  </div>
                )}
              </div>

              {/* Stats */}
              <div className="divider"></div>
              <h3 className="text-lg font-semibold mb-2">
                <i className="fa-solid fa-chart-simple mr-2"></i>
                Your Stats
              </h3>
              <div className="stats shadow bg-base-100">
                <div className="stat">
                  <div className="stat-title">Wins</div>
                  <div className="stat-value text-success">{player.winCount}</div>
                </div>
                <div className="stat">
                  <div className="stat-title">Losses</div>
                  <div className="stat-value text-error">{player.loseCount}</div>
                </div>
                {player.winCount + player.loseCount > 0 && (
                  <div className="stat">
                    <div className="stat-title">Win Rate</div>
                    <div className="stat-value text-primary">
                      {((player.winCount / (player.winCount + player.loseCount)) * 100).toFixed(1)}%
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Player Menu */}
        <div className="card bg-base-200 shadow-xl mb-6">
          <div className="card-body">
            <h3 className="text-lg font-semibold mb-4">
              <i className="fa-solid fa-gamepad mr-2"></i>
              Player Menu
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Link to="/lobby" className="btn btn-success btn-lg col-span-full">
                <i className="fa-solid fa-users mr-2"></i>
                Enter Battle Lobby
              </Link>
              <Link to="/cards" className="btn btn-primary">
                <i className="fa-solid fa-cards mr-2"></i>
                Card Inventory
              </Link>
              <Link to="/decks" className="btn btn-primary">
                <i className="fa-solid fa-layer-group mr-2"></i>
                Manage Decks
              </Link>
              <Link to="/partners" className="btn btn-primary">
                <i className="fa-solid fa-paw mr-2"></i>
                My Partners
              </Link>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex gap-4 justify-center">
          {isAdmin && (
            <Link to="/admin" className="btn btn-error">
              <i className="fa-solid fa-shield-halved mr-2"></i>
              Admin Dashboard
            </Link>
          )}
          <a href="/signout" className="btn btn-ghost">
            <i className="fa-solid fa-right-from-bracket mr-2"></i>
            Sign Out
          </a>
        </div>
      </div>
    </main>
  );
}

export default Home;
