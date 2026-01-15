import { useState, useEffect } from "react";
import { useCardInfoStore } from "../store/cardInfoStore";
import { CardInfoEventBus } from "../eventBuses/CardInfoEventBus";
import { cardData } from "../loaders/cardData";
import { CardEventBus } from "../eventBuses/CardEventBus";

/**
 * Debug Panel for CardInfo
 * Provides controls for testing CardInfo object features
 */
export function CardInfoDebugPanel() {
  const { zonesVisible, displayMode } = useCardInfoStore();

  const [availableCards, setAvailableCards] = useState<Array<{ number: string; name: string; specialty: string }>>([]);
  const [selectedCardId, setSelectedCardId] = useState("");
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

  // Handle card selection
  const handleCardSelect = (cardId: string) => {
    setSelectedCardId(cardId);

    if (cardId === "") {
      // Clear card data when "None" is selected
      CardInfoEventBus.emit("cardInfo:clearCardData", undefined);
    } else {
      const card = cardData.getCard(cardId);
      if (card) {
        CardInfoEventBus.emit("cardInfo:setCardData", card);
      }
    }
  };

  const toggleZonesVisible = () => {
    const newZonesVisible = !zonesVisible;
    console.log(`[CardInfoDebugPanel] Toggle clicked - current: ${zonesVisible}, new: ${newZonesVisible}`);
    CardInfoEventBus.emit("cardInfo:setZonesVisible", newZonesVisible);
  };

  const handleDisplayModeChange = (mode: "hidden" | "top" | "bottom") => {
    CardInfoEventBus.emit("cardInfo:setDisplayMode", mode);
  };

  return (
    <div
      className="fixed right-0 top-0 h-screen overflow-y-auto bg-gray-900 text-white p-4 border-l border-gray-700"
      style={{ width: "400px" }}
    >
      <h2 className="text-xl font-bold mb-4 text-blue-400">
        CardInfo Debug Panel
      </h2>

      {/* Card Selector */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-yellow-400">
          Card Selection
        </h3>
        <div className="bg-gray-800 p-3 rounded">
          <label className="text-gray-400 block mb-2 text-sm font-semibold">Select Card:</label>
          <select
            value={selectedCardId}
            onChange={(e) => handleCardSelect(e.target.value)}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 text-white rounded focus:outline-none focus:border-blue-500"
          >
            <option value="">None</option>
            {availableCards.map((card) => (
              <option key={card.number} value={card.number}>
                {card.number} - {card.name}
              </option>
            ))}
          </select>
          <div className="mt-2 text-xs text-gray-500">
            Sets card data via CardInfoEventBus
          </div>
        </div>
      </div>

      {/* Test Controls */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-yellow-400">
          Test Controls
        </h3>
        <div className="space-y-2">
          {/* Display Mode Radio Buttons */}
          <div className="bg-gray-800 p-3 rounded">
            <label className="text-gray-400 block mb-2 text-sm font-semibold">Display Mode:</label>
            <div className="space-y-2">
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="displayMode"
                  value="hidden"
                  checked={displayMode === "hidden"}
                  onChange={() => handleDisplayModeChange("hidden")}
                  className="mr-2"
                />
                <span className="text-gray-300">Hidden</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="displayMode"
                  value="top"
                  checked={displayMode === "top"}
                  onChange={() => handleDisplayModeChange("top")}
                  className="mr-2"
                />
                <span className="text-green-400">Show On Top</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="displayMode"
                  value="bottom"
                  checked={displayMode === "bottom"}
                  onChange={() => handleDisplayModeChange("bottom")}
                  className="mr-2"
                />
                <span className="text-blue-400">Show On Bottom</span>
              </label>
            </div>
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
              <li>Click and drag on CardInfo to measure zones</li>
              <li>Coordinates are relative to CardInfo (0,0 = top-left)</li>
              <li>Values logged to console</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Info Section */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2 text-green-400">
          About CardInfo
        </h3>
        <div className="bg-gray-800 p-3 rounded text-sm text-gray-300">
          <p className="mb-2">
            <strong>CardInfo Object:</strong> Card information display panel for showing detailed card stats, effects, and artwork.
          </p>
          <p className="mb-2">
            <strong>Zone Plotting:</strong> Use the toggle above to enable interactive zone measurement for layout design.
          </p>
          <p>
            <strong>Background:</strong> Uses card-info.png with automatic dimension detection.
          </p>
        </div>
      </div>
    </div>
  );
}
