import { useUser } from "@react-app/store/authStore";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { Link, useNavigate } from "react-router-dom";
import { Eden } from "@react-app/lib/api";
import { useState } from "react";
import { tryError } from "@utils/tryError";

/**
 * Admin page component
 * Only accessible to admin users
 * TODO: Implement admin features
 */
function Admin() {
  const navigate = useNavigate();
  const user = useUser();
  const [isPurging, setIsPurging] = useState(false);

  if (!user) {
    return null;
  }

  const handlePurgeRooms = async () => {
    if (!confirm("Are you sure you want to purge ALL battle rooms? This will clear both database and in-memory state.")) {
      return;
    }

    setIsPurging(true);

    const [response, error] = await tryError(() =>
      Eden.api.battle["purge-rooms"].post()
    );

    if (error) {
      console.error("Failed to purge battle rooms:", error);
      alert("Failed to purge battle rooms");
      setIsPurging(false);
      return;
    }

    if (response?.data?.success) {
      alert(response.data.message);
    } else {
      alert("Failed to purge battle rooms");
    }

    setIsPurging(false);
  };

  return (
    <main className="min-h-screen bg-base-100 p-8">
      {/* Theme Switcher */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeSwitcher />
      </div>

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">
            <i className="fa-solid fa-shield-halved mr-2"></i>
            Admin Dashboard
          </h1>
          <p className="text-lg opacity-70">Welcome, {user.username}!</p>
        </div>

        {/* Admin Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <Link to="/admin/cards" className="card bg-base-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-layer-group"></i>
                Card Database
              </h2>
              <p className="opacity-70">View all master cards and details</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm">
                  <i className="fa-solid fa-arrow-right"></i>
                  Open
                </button>
              </div>
            </div>
          </Link>

          <Link to="/admin/give-cards" className="card bg-base-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-gift"></i>
                Give Cards
              </h2>
              <p className="opacity-70">Give cards to players for testing</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm">
                  <i className="fa-solid fa-arrow-right"></i>
                  Open
                </button>
              </div>
            </div>
          </Link>

          <Link to="/admin/player-tools" className="card bg-base-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-tools"></i>
                Player Tools
              </h2>
              <p className="opacity-70">Manage players: gift all cards, reset data, ban/unban</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm">
                  <i className="fa-solid fa-arrow-right"></i>
                  Open
                </button>
              </div>
            </div>
          </Link>

          <Link to="/admin/partners" className="card bg-base-200 shadow-xl hover:shadow-2xl transition-shadow">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-paw"></i>
                Partner Management
              </h2>
              <p className="opacity-70">Register and manage player partners</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm">
                  <i className="fa-solid fa-arrow-right"></i>
                  Open
                </button>
              </div>
            </div>
          </Link>

          <div className="card bg-error text-error-content shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-trash-can"></i>
                Purge Battle Rooms
              </h2>
              <p className="opacity-70">Clear all battle rooms (database + in-memory state). Use when stale rooms block testing.</p>
              <div className="card-actions justify-end">
                <button
                  onClick={handlePurgeRooms}
                  className="btn btn-error btn-sm"
                  disabled={isPurging}
                >
                  <i className="fa-solid fa-trash"></i>
                  {isPurging ? "Purging..." : "Purge All Rooms"}
                </button>
              </div>
            </div>
          </div>

          <div className="card bg-base-200 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-users"></i>
                User Management
              </h2>
              <p className="opacity-70">Manage users and permissions</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>

          <div className="card bg-base-200 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-database"></i>
                Database
              </h2>
              <p className="opacity-70">Database management tools</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>

          <div className="card bg-base-200 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-chart-line"></i>
                Analytics
              </h2>
              <p className="opacity-70">View game statistics and analytics</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>

          <div className="card bg-base-200 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-server"></i>
                Server Status
              </h2>
              <p className="opacity-70">Monitor server health and performance</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>

          <div className="card bg-base-200 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-gears"></i>
                Settings
              </h2>
              <p className="opacity-70">Configure system settings</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>

          <div className="card bg-base-200 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-newspaper"></i>
                Logs
              </h2>
              <p className="opacity-70">View system and application logs</p>
              <div className="card-actions justify-end">
                <button className="btn btn-primary btn-sm" disabled>
                  Coming Soon
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex justify-center">
          <button onClick={() => navigate(-1)} className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Game
          </button>
        </div>
      </div>
    </main>
  );
}

export default Admin;
