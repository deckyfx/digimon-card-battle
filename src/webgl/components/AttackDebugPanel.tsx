import { useState } from "react";

/**
 * Debug Panel for Attack Object
 * Provides controls for testing Attack object animations
 */
export function AttackDebugPanel() {
  const [selectedPlayerAttack, setSelectedPlayerAttack] = useState<"circle" | "triangle" | "cross" | "none">("none");
  const [selectedOpponentAttack, setSelectedOpponentAttack] = useState<"circle" | "triangle" | "cross" | "none">("none");

  const triggerPlayerAttack = (attackType: "circle" | "triangle" | "cross") => {
    setSelectedPlayerAttack(attackType);
    // Emit custom event for Phaser to listen to
    window.dispatchEvent(new CustomEvent("attack:player", { detail: { attackType } }));
  };

  const triggerOpponentAttack = (attackType: "circle" | "triangle" | "cross") => {
    setSelectedOpponentAttack(attackType);
    // Emit custom event for Phaser to listen to
    window.dispatchEvent(new CustomEvent("attack:opponent", { detail: { attackType } }));
  };

  const resetPlayerAttack = () => {
    setSelectedPlayerAttack("none");
    window.dispatchEvent(new CustomEvent("attack:player:reset"));
  };

  const resetOpponentAttack = () => {
    setSelectedOpponentAttack("none");
    window.dispatchEvent(new CustomEvent("attack:opponent:reset"));
  };

  return (
    <div
      className="fixed right-0 top-0 h-screen overflow-y-auto bg-gray-900 text-white p-4 border-l border-gray-700"
      style={{ width: "350px" }}
    >
      <h2 className="text-xl font-bold mb-4 text-blue-400">
        Attack Debug Panel
      </h2>

      {/* Player Attack Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-green-400">
          Player Attack
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3">
          <div className="space-y-2">
            <button
              onClick={() => triggerPlayerAttack("circle")}
              className={`w-full px-4 py-2 rounded text-sm ${
                selectedPlayerAttack === "circle"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              ⭕ Circle Attack
            </button>
            <button
              onClick={() => triggerPlayerAttack("triangle")}
              className={`w-full px-4 py-2 rounded text-sm ${
                selectedPlayerAttack === "triangle"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              🔺 Triangle Attack
            </button>
            <button
              onClick={() => triggerPlayerAttack("cross")}
              className={`w-full px-4 py-2 rounded text-sm ${
                selectedPlayerAttack === "cross"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              ❌ Cross Attack
            </button>
          </div>
          <button
            onClick={resetPlayerAttack}
            className="w-full px-4 py-2 rounded text-sm bg-red-600 hover:bg-red-700"
          >
            🔄 Reset Player Attack
          </button>
          {selectedPlayerAttack !== "none" && (
            <div className="text-xs text-gray-400 p-2 bg-gray-700 rounded">
              Current: <span className="text-green-400">{selectedPlayerAttack}</span>
            </div>
          )}
        </div>
      </div>

      {/* Opponent Attack Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-orange-400">
          Opponent Attack
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3">
          <div className="space-y-2">
            <button
              onClick={() => triggerOpponentAttack("circle")}
              className={`w-full px-4 py-2 rounded text-sm ${
                selectedOpponentAttack === "circle"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              ⭕ Circle Attack
            </button>
            <button
              onClick={() => triggerOpponentAttack("triangle")}
              className={`w-full px-4 py-2 rounded text-sm ${
                selectedOpponentAttack === "triangle"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              🔺 Triangle Attack
            </button>
            <button
              onClick={() => triggerOpponentAttack("cross")}
              className={`w-full px-4 py-2 rounded text-sm ${
                selectedOpponentAttack === "cross"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-gray-600 hover:bg-gray-700"
              }`}
            >
              ❌ Cross Attack
            </button>
          </div>
          <button
            onClick={resetOpponentAttack}
            className="w-full px-4 py-2 rounded text-sm bg-red-600 hover:bg-red-700"
          >
            🔄 Reset Opponent Attack
          </button>
          {selectedOpponentAttack !== "none" && (
            <div className="text-xs text-gray-400 p-2 bg-gray-700 rounded">
              Current: <span className="text-orange-400">{selectedOpponentAttack}</span>
            </div>
          )}
        </div>
      </div>

      {/* Info Section */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-purple-400">
          Animation Info
        </h3>
        <div className="bg-gray-800 p-3 rounded text-sm text-gray-300 space-y-2">
          <p>
            <strong>Slide Directions:</strong>
          </p>
          <ul className="list-disc list-inside pl-2 space-y-1">
            <li>Triangle: Left → Center</li>
            <li>Cross: Right → Center</li>
            <li>Circle: Bottom/Top → Center</li>
          </ul>
          <p className="mt-2">
            <strong>Player vs Opponent:</strong>
          </p>
          <ul className="list-disc list-inside pl-2 space-y-1">
            <li>Player: Circle from bottom</li>
            <li>Opponent: Circle from top</li>
          </ul>
          <p className="mt-2 text-xs text-yellow-400">
            💡 Attack buttons trigger slide-in animation + RMMV animation at center
          </p>
        </div>
      </div>
    </div>
  );
}
