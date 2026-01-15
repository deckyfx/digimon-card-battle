import { useState, useEffect } from "react";
import { useSelectAttackStore } from "../store/selectAttackStore";
import { SelectAttackEventBus } from "../eventBuses/SelectAttackEventBus";
import { cardData } from "../loaders/cardData";
import { CardEventBus } from "../eventBuses/CardEventBus";

/**
 * Debug Panel for SelectAttack
 * Provides controls for testing SelectAttack object features
 */
export function SelectAttackDebugPanel() {
  const { zonesVisible, opponentVisible, playerVisible } = useSelectAttackStore();

  const [availableCards, setAvailableCards] = useState<Array<{ number: string; name: string; specialty: string }>>([]);
  const [selectedOpponentCardId, setSelectedOpponentCardId] = useState("");
  const [selectedPlayerCardId, setSelectedPlayerCardId] = useState("");
  const [opponentHP, setOpponentHP] = useState<string>("");
  const [playerHP, setPlayerHP] = useState<string>("");
  const [opponentTurn, setOpponentTurn] = useState<"none" | "1st" | "2nd">("none");
  const [playerTurn, setPlayerTurn] = useState<"none" | "1st" | "2nd">("none");
  const [opponentAttackLocked, setOpponentAttackLocked] = useState(false);
  const [playerAttackLocked, setPlayerAttackLocked] = useState(false);
  const [cardsLoaded, setCardsLoaded] = useState(false);

  // Load card data on mount
  useEffect(() => {
    const handleCardDataLoaded = () => {
      const cards = cardData.getAllCards().map((card) => ({
        number: card.number,
        name: card.name,
        specialty: card.specialty,
      }));
      setAvailableCards(cards);
      setCardsLoaded(true);
    };

    CardEventBus.on("system:cardDataLoaded", handleCardDataLoaded);

    return () => {
      CardEventBus.off("system:cardDataLoaded", handleCardDataLoaded);
    };
  }, []);

  // Listen for attack selection events
  useEffect(() => {
    const handleOpponentAttackSelected = () => {
      setOpponentAttackLocked(true);
    };

    const handlePlayerAttackSelected = () => {
      setPlayerAttackLocked(true);
    };

    SelectAttackEventBus.on("selectAttack:opponentAttackSelected", handleOpponentAttackSelected);
    SelectAttackEventBus.on("selectAttack:playerAttackSelected", handlePlayerAttackSelected);

    return () => {
      SelectAttackEventBus.off("selectAttack:opponentAttackSelected", handleOpponentAttackSelected);
      SelectAttackEventBus.off("selectAttack:playerAttackSelected", handlePlayerAttackSelected);
    };
  }, []);

  // Handle opponent card selection
  const handleOpponentCardSelect = (cardId: string) => {
    setSelectedOpponentCardId(cardId);

    if (cardId === "") {
      SelectAttackEventBus.emit("selectAttack:clearOpponentCardData", undefined);
      setOpponentHP(""); // Clear HP input
    } else {
      const card = cardData.getCard(cardId);
      if (card) {
        SelectAttackEventBus.emit("selectAttack:setOpponentCardData", card);
        setOpponentHP(card.hp.toString()); // Initialize HP to base HP
      }
    }
  };

  // Handle player card selection
  const handlePlayerCardSelect = (cardId: string) => {
    setSelectedPlayerCardId(cardId);

    if (cardId === "") {
      SelectAttackEventBus.emit("selectAttack:clearPlayerCardData", undefined);
      setPlayerHP(""); // Clear HP input
    } else {
      const card = cardData.getCard(cardId);
      if (card) {
        SelectAttackEventBus.emit("selectAttack:setPlayerCardData", card);
        setPlayerHP(card.hp.toString()); // Initialize HP to base HP
      }
    }
  };

  // Handle opponent HP change
  const handleOpponentHPChange = (hp: string) => {
    setOpponentHP(hp);
    const hpValue = parseInt(hp);
    if (!isNaN(hpValue) && hpValue >= 0) {
      SelectAttackEventBus.emit("selectAttack:setOpponentHP", hpValue);
    }
  };

  // Handle player HP change
  const handlePlayerHPChange = (hp: string) => {
    setPlayerHP(hp);
    const hpValue = parseInt(hp);
    if (!isNaN(hpValue) && hpValue >= 0) {
      SelectAttackEventBus.emit("selectAttack:setPlayerHP", hpValue);
    }
  };

  // Handle opponent turn change
  const handleOpponentTurnChange = (turn: "none" | "1st" | "2nd") => {
    setOpponentTurn(turn);
    if (turn === "none") {
      SelectAttackEventBus.emit("selectAttack:clearOpponentTurn", undefined);
    } else {
      SelectAttackEventBus.emit("selectAttack:setOpponentTurn", turn);
    }
  };

  // Handle player turn change
  const handlePlayerTurnChange = (turn: "none" | "1st" | "2nd") => {
    setPlayerTurn(turn);
    if (turn === "none") {
      SelectAttackEventBus.emit("selectAttack:clearPlayerTurn", undefined);
    } else {
      SelectAttackEventBus.emit("selectAttack:setPlayerTurn", turn);
    }
  };

  const toggleZonesVisible = () => {
    const newZonesVisible = !zonesVisible;
    console.log(`[SelectAttackDebugPanel] Toggle clicked - current: ${zonesVisible}, new: ${newZonesVisible}`);
    SelectAttackEventBus.emit("selectAttack:setZonesVisible", newZonesVisible);
  };

  const toggleOpponentVisible = () => {
    const newVisible = !opponentVisible;
    SelectAttackEventBus.emit("selectAttack:setOpponentVisible", newVisible);
  };

  const togglePlayerVisible = () => {
    const newVisible = !playerVisible;
    SelectAttackEventBus.emit("selectAttack:setPlayerVisible", newVisible);
  };

  const displayBoth = () => {
    SelectAttackEventBus.emit("selectAttack:setOpponentVisible", true);
    SelectAttackEventBus.emit("selectAttack:setPlayerVisible", true);
  };

  const hideBoth = () => {
    SelectAttackEventBus.emit("selectAttack:setOpponentVisible", false);
    SelectAttackEventBus.emit("selectAttack:setPlayerVisible", false);
  };

  return (
    <div
      className="fixed right-0 top-0 h-screen overflow-y-auto bg-gray-900 text-white p-4 border-l border-gray-700"
      style={{ width: "400px" }}
    >
      <h2 className="text-xl font-bold mb-4 text-blue-400">
        SelectAttack Debug Panel
      </h2>

      {/* Global Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-yellow-400">
          Global Controls
        </h3>
        <div className="space-y-2">
          {/* Display/Hide Both Buttons */}
          <div className="bg-gray-800 p-3 rounded space-y-2">
            <button
              onClick={displayBoth}
              className="w-full px-4 py-2 rounded text-sm bg-green-600 hover:bg-green-700"
            >
              ✅ Display Both Panels
            </button>
            <button
              onClick={hideBoth}
              className="w-full px-4 py-2 rounded text-sm bg-red-600 hover:bg-red-700"
            >
              ❌ Hide Both Panels
            </button>
          </div>

          {/* Debug Zones Toggle */}
          <button
            onClick={toggleZonesVisible}
            className={`w-full px-4 py-2 rounded text-sm ${
              zonesVisible
                ? "bg-purple-600 hover:bg-purple-700"
                : "bg-gray-600 hover:bg-gray-700"
            }`}
          >
            {zonesVisible ? "✅ Zone Plotting ON" : "❌ Zone Plotting OFF"}
          </button>

          <div className="text-xs text-gray-400 mt-2 p-2 bg-gray-800 rounded">
            <p className="mb-1">📏 Zone Plotting Instructions:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Click and drag on SelectAttack to measure zones</li>
              <li>Coordinates are relative to SelectAttack (0,0 = top-left)</li>
              <li>Values logged to console</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Opponent Panel Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-orange-400">
          Opponent Panel (Top)
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3">
          {/* Visibility Checkbox */}
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={opponentVisible}
              onChange={toggleOpponentVisible}
              className="mr-2 w-4 h-4"
            />
            <span className="text-gray-300">Display Opponent Panel</span>
          </label>

          {/* Card Selector */}
          <div>
            <label className="text-gray-400 block mb-2 text-sm font-semibold">
              Opponent Card:
            </label>
            <select
              value={selectedOpponentCardId}
              onChange={(e) => handleOpponentCardSelect(e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded focus:outline-none focus:border-orange-500"
            >
              <option value="">None</option>
              {availableCards.map((card) => (
                <option key={card.number} value={card.number}>
                  {card.number} - {card.name}
                </option>
              ))}
            </select>
          </div>

          {/* HP Input */}
          <div>
            <label className="text-gray-400 block mb-2 text-sm font-semibold">
              Current HP:
            </label>
            <input
              type="number"
              value={opponentHP}
              onChange={(e) => handleOpponentHPChange(e.target.value)}
              placeholder="HP"
              min="0"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Turn Indicator */}
          <div>
            <label className="text-gray-400 block mb-2 text-sm font-semibold">
              Turn Indicator:
            </label>
            <div className="space-y-2">
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="opponentTurn"
                  value="none"
                  checked={opponentTurn === "none"}
                  onChange={() => handleOpponentTurnChange("none")}
                  className="mr-2"
                />
                <span className="text-gray-300">None</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="opponentTurn"
                  value="1st"
                  checked={opponentTurn === "1st"}
                  onChange={() => handleOpponentTurnChange("1st")}
                  className="mr-2"
                />
                <span className="text-yellow-400">1st Attack</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="opponentTurn"
                  value="2nd"
                  checked={opponentTurn === "2nd"}
                  onChange={() => handleOpponentTurnChange("2nd")}
                  className="mr-2"
                />
                <span className="text-green-400">2nd Attack</span>
              </label>
            </div>
          </div>

          {/* Unlock Button */}
          {opponentAttackLocked && (
            <div>
              <label className="text-gray-400 block mb-2 text-sm font-semibold">
                Attack Selection:
              </label>
              <button
                onClick={() => {
                  SelectAttackEventBus.emit("selectAttack:unlockOpponentAttack", undefined);
                  setOpponentAttackLocked(false);
                }}
                className="w-full px-4 py-2 rounded text-sm bg-yellow-600 hover:bg-yellow-700"
              >
                🔓 Unlock Attack Selection
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Player Panel Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-blue-400">
          Player Panel (Bottom)
        </h3>
        <div className="bg-gray-800 p-3 rounded space-y-3">
          {/* Visibility Checkbox */}
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={playerVisible}
              onChange={togglePlayerVisible}
              className="mr-2 w-4 h-4"
            />
            <span className="text-gray-300">Display Player Panel</span>
          </label>

          {/* Card Selector */}
          <div>
            <label className="text-gray-400 block mb-2 text-sm font-semibold">
              Player Card:
            </label>
            <select
              value={selectedPlayerCardId}
              onChange={(e) => handlePlayerCardSelect(e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded focus:outline-none focus:border-blue-500"
            >
              <option value="">None</option>
              {availableCards.map((card) => (
                <option key={card.number} value={card.number}>
                  {card.number} - {card.name}
                </option>
              ))}
            </select>
          </div>

          {/* HP Input */}
          <div>
            <label className="text-gray-400 block mb-2 text-sm font-semibold">
              Current HP:
            </label>
            <input
              type="number"
              value={playerHP}
              onChange={(e) => handlePlayerHPChange(e.target.value)}
              placeholder="HP"
              min="0"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Turn Indicator */}
          <div>
            <label className="text-gray-400 block mb-2 text-sm font-semibold">
              Turn Indicator:
            </label>
            <div className="space-y-2">
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="playerTurn"
                  value="none"
                  checked={playerTurn === "none"}
                  onChange={() => handlePlayerTurnChange("none")}
                  className="mr-2"
                />
                <span className="text-gray-300">None</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="playerTurn"
                  value="1st"
                  checked={playerTurn === "1st"}
                  onChange={() => handlePlayerTurnChange("1st")}
                  className="mr-2"
                />
                <span className="text-yellow-400">1st Attack</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="playerTurn"
                  value="2nd"
                  checked={playerTurn === "2nd"}
                  onChange={() => handlePlayerTurnChange("2nd")}
                  className="mr-2"
                />
                <span className="text-green-400">2nd Attack</span>
              </label>
            </div>
          </div>

          {/* Unlock Button */}
          {playerAttackLocked && (
            <div>
              <label className="text-gray-400 block mb-2 text-sm font-semibold">
                Attack Selection:
              </label>
              <button
                onClick={() => {
                  SelectAttackEventBus.emit("selectAttack:unlockPlayerAttack", undefined);
                  setPlayerAttackLocked(false);
                }}
                className="w-full px-4 py-2 rounded text-sm bg-yellow-600 hover:bg-yellow-700"
              >
                🔓 Unlock Attack Selection
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Info Section */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-green-400">
          About SelectAttack
        </h3>
        <div className="bg-gray-800 p-3 rounded text-sm text-gray-300">
          <p className="mb-2">
            <strong>SelectAttack Object:</strong> Attack selection display panel for showing attack options during battle.
          </p>
          <p className="mb-2">
            <strong>Dual Panels:</strong> Opponent panel (top, orange border) and Player panel (bottom, blue border).
          </p>
          <p className="mb-2">
            <strong>Entrance Animation:</strong> Opponent slides down, Player slides up (200ms).
          </p>
          <p>
            <strong>Zone Plotting:</strong> Enable interactive zone measurement for layout design.
          </p>
        </div>
      </div>
    </div>
  );
}
