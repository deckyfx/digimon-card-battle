import { useUser } from "@react-app/store/authStore";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { Link, useNavigate } from "react-router-dom";

/**
 * Admin page component
 * Only accessible to admin users
 * TODO: Implement admin features
 */
function Admin() {
  const navigate = useNavigate();
  const user = useUser();

  if (!user) {
    return null;
  }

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

          <div className="card bg-warning text-warning-content shadow-xl">
            <div className="card-body">
              <h2 className="card-title">
                <i className="fa-solid fa-vial"></i>
                Test Battle Arena
              </h2>
              <p className="opacity-70">Dev mode: Battle using first 2 players from database (bypasses matchmaking)</p>
              <div className="card-actions justify-end gap-2">
                <Link to="/battle?dev=true&as=player1" className="btn btn-warning btn-sm">
                  <i className="fa-solid fa-user"></i>
                  Play as Player 1
                </Link>
                <Link to="/battle?dev=true&as=player2" className="btn btn-warning btn-sm">
                  <i className="fa-solid fa-user"></i>
                  Play as Player 2
                </Link>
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
