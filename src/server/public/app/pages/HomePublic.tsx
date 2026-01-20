import { Link } from "react-router-dom";
import { ThemeSwitcher } from "../components/ThemeSwitcher";

function Home() {
  return (
    <main className="min-h-screen bg-base-100 p-8">
      {/* Theme Switcher */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeSwitcher />
      </div>

      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center max-w-md">
          <h1 className="text-5xl font-bold mb-8">Digimon Card Battle</h1>
          <p className="mb-8 text-lg opacity-70">Welcome to the game!</p>

          <div className="flex gap-4 justify-center">
            <Link to="/signin">
              <button className="btn btn-primary">
                <i className="fa-solid fa-right-to-bracket mr-2"></i>
                Sign In
              </button>
            </Link>
            <Link to="/signup">
              <button className="btn btn-secondary">
                <i className="fa-solid fa-user-plus mr-2"></i>
                Sign Up
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        <div className="card bg-base-200 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-gamepad"></i>
              Battle
            </h2>
            <p className="opacity-70">Engage in epic card battles</p>
          </div>
        </div>

        <div className="card bg-base-200 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-layer-group"></i>
              Deck Builder
            </h2>
            <p className="opacity-70">Build your ultimate deck</p>
          </div>
        </div>

        <div className="card bg-base-200 shadow-xl">
          <div className="card-body">
            <h2 className="card-title">
              <i className="fa-solid fa-dragon"></i>
              Partners
            </h2>
            <p className="opacity-70">Manage your partner Digimon</p>
          </div>
        </div>
      </div>
    </main>
  );
}

export default Home;
