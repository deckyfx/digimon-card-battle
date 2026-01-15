import { useState, useEffect } from "react";
import { useCardDebugStore } from "../store/cardDebugStore";
import { CardEventBus } from "../eventBuses/CardEventBus";
import { cardData } from "../loaders/cardData";

/**
 * Card Debug Panel Component
 * Controls for manipulating the demo card in the game
 */
export function CardDebugPanel() {
  const {
    particleCount,
    spawnRadius,
    particleDuration,
    growEffect,
    flashDuration,
    direction,
    movement,
    text,
    setParticleCount,
    setSpawnRadius,
    setParticleDuration,
    setGrowEffect,
    setFlashDuration,
    setDirection,
    setMovement,
    setText,
  } = useCardDebugStore();

  const [availableCards, setAvailableCards] = useState<Array<{ number: string; name: string; specialty: string }>>([]);
  const [selectedCardId, setSelectedCardId] = useState("002");
  const [cardsLoaded, setCardsLoaded] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<"deck" | "hand" | "trash" | "dp" | "active" | "support">("deck");
  const [isFaceUp, setIsFaceUp] = useState(false); // Track current face state
  const [isEffectsExpanded, setIsEffectsExpanded] = useState(false); // Track Effects section collapse state
  const [displayHP, setDisplayHP] = useState(false); // Track HP display state
  const [hp, setHp] = useState(0); // Track HP value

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

  // Set initial card when card data is loaded
  useEffect(() => {
    if (cardsLoaded) {
      const card = cardData.getCard(selectedCardId);
      if (card) {
        CardEventBus.emit("card:setCardData", card);
        // Update HP from card data
        setHp(card.hp);
      }
    }
  }, [cardsLoaded, selectedCardId]);

  // Handle card selection
  const handleCardSelect = (cardId: string) => {
    setSelectedCardId(cardId);
    const card = cardData.getCard(cardId);
    if (card) {
      CardEventBus.emit("card:setCardData", card);
      // Update HP from card data
      setHp(card.hp);
    }
  };

  // HP display handlers
  const handleDisplayHPToggle = (checked: boolean) => {
    setDisplayHP(checked);
    CardEventBus.emit("card:setDisplayHP", checked);
  };

  const handleHPChange = (value: number) => {
    setHp(value);
    CardEventBus.emit("card:setHP", value);
  };

  // Event handlers
  const handleBrightEffect = () => {
    CardEventBus.emit("card:brightEffect", {
      particleCount,
      spawnRadius,
      particleDuration,
      growEffect,
      flashDuration,
      direction,
      movement,
      text,
    });
  };

  const handleToggleHighlight = () => {
    CardEventBus.emit("card:toggleHighlight", undefined);
  };

  const handleSetBadge = (type: "ok" | "half" | "quarter" | null, duration?: number) => {
    CardEventBus.emit("card:setBadge", { type, duration });
  };

  const handleToggleReflection = () => {
    CardEventBus.emit("card:toggleReflection", undefined);
  };

  // Position constants for move+flip animations
  const HAND_POSITION = { x: 640, y: 500 }; // Center screen, lower area
  const ACTIVE_POSITION = { x: 500, y: 350 }; // Above hand
  const DP_POSITION = { x: 300, y: 350 }; // Left side of active, above hand
  const SUPPORT_POSITION = { x: 700, y: 350 }; // Right side of active, above hand
  const DECK_POSITION = { x: 200, y: 500 }; // Left side, lower area
  const TRASH_POSITION = { x: 200, y: 200 }; // Above deck, same x

  // Move+Flip animation handlers
  // Rule: face up cards remain face up UNLESS moving TO deck
  // Rule: face down cards FROM deck flip to face up UNLESS moving TO support

  const handleDeckToHand = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: HAND_POSITION,
      targetState: "normal",
      targetFaceUp: true, // Deck card flips to face up
    });
    setCurrentLocation("hand");
    setIsFaceUp(true);
  };

  const handleDeckToSupport = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: SUPPORT_POSITION,
      targetState: "normal",
      targetFaceUp: false, // Deck to support stays face down
    });
    setCurrentLocation("support");
    setIsFaceUp(false);
  };

  const handleDeckToTrash = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: TRASH_POSITION,
      targetState: "pilled",
      targetFaceUp: true, // Deck card flips to face up
    });
    setCurrentLocation("trash");
    setIsFaceUp(true);
  };

  const handleHandToActive = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: ACTIVE_POSITION,
      targetState: "normal",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("active");
  };

  const handleHandToDP = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: DP_POSITION,
      targetState: "stocked",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("dp");
  };

  const handleHandToSupport = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: SUPPORT_POSITION,
      targetState: "normal",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("support");
  };

  const handleHandToTrash = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: TRASH_POSITION,
      targetState: "pilled",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("trash");
  };

  const handleTrashToDeck = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: DECK_POSITION,
      targetState: "pilled",
      targetFaceUp: false, // Moving TO deck becomes face down
    });
    setCurrentLocation("deck");
    setIsFaceUp(false);
  };

  const handleDPToHand = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: HAND_POSITION,
      targetState: "normal",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("hand");
  };

  const handleDPToTrash = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: TRASH_POSITION,
      targetState: "pilled",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("trash");
  };

  const handleActiveToHand = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: HAND_POSITION,
      targetState: "normal",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("hand");
  };

  const handleActiveToTrash = () => {
    CardEventBus.emit("card:transition", {
      targetPosition: TRASH_POSITION,
      targetState: "pilled",
      targetFaceUp: isFaceUp, // Maintain current face state
    });
    setCurrentLocation("trash");
  };

  const handleSupportToHand = () => {
    const targetFaceUp = true; // Support to hand always flips to face up
    CardEventBus.emit("card:transition", {
      targetPosition: HAND_POSITION,
      targetState: "normal",
      targetFaceUp: targetFaceUp,
    });
    setCurrentLocation("hand");
    setIsFaceUp(targetFaceUp);
  };

  const handleSupportToTrash = () => {
    const targetFaceUp = true; // Support to trash flips to face up
    CardEventBus.emit("card:transition", {
      targetPosition: TRASH_POSITION,
      targetState: "pilled",
      targetFaceUp: targetFaceUp,
    });
    setCurrentLocation("trash");
    setIsFaceUp(targetFaceUp);
  };

  return (
    <div className="w-80 bg-slate-800 p-6 overflow-y-auto border-l-2 border-slate-700 text-white font-sans">
      <h2 className="mt-0 text-xl font-bold text-blue-400 border-b-2 border-slate-700 pb-3 mb-5">
        🃏 Card Debug Panel
      </h2>

      {/* Card Selector */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Card Selection</h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Select Card</label>
        <select
          value={selectedCardId}
          onChange={(e) => handleCardSelect(e.target.value)}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          {availableCards.map((card) => (
            <option key={card.number} value={card.number}>
              {card.number} - {card.name}
            </option>
          ))}
        </select>
        <div className="mt-2 text-xs text-slate-500">
          Sets card data via setCardData() method
        </div>
      </div>

      {/* HP Display */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">HP Display</h3>
      <div className="mb-4">
        <label className="flex items-center mb-3">
          <input
            type="checkbox"
            checked={displayHP}
            onChange={(e) => handleDisplayHPToggle(e.target.checked)}
            className="mr-2"
          />
          <span className="text-xs text-slate-400">Display HP Bar</span>
        </label>
        <label className="block text-xs text-slate-400 mb-1">HP Value</label>
        <input
          type="number"
          value={hp}
          onChange={(e) => handleHPChange(parseInt(e.target.value) || 0)}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
          min="0"
          max="9999"
        />
        <div className="mt-2 text-xs text-slate-500">
          HP shows when: displayHP=true AND faceUp=true AND state=normal
        </div>
      </div>

      {/* Effects */}
      <fieldset className="border border-slate-600 rounded px-4 pb-4 mb-4">
        <legend
          onClick={() => setIsEffectsExpanded(!isEffectsExpanded)}
          className="text-sm font-semibold text-slate-200 px-2 cursor-pointer hover:text-blue-400 transition-colors select-none"
        >
          {isEffectsExpanded ? "▼" : "▶"} Effects
        </legend>
        {isEffectsExpanded && (
          <>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Particle Count</label>
              <input
                type="number"
                value={particleCount}
                onChange={(e) => setParticleCount(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
                min="50"
                max="500"
                step="50"
              />
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Spawn Radius</label>
              <input
                type="number"
                value={spawnRadius}
                onChange={(e) => setSpawnRadius(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
                min="50"
                max="500"
                step="10"
              />
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Particle Duration (ms)</label>
              <input
                type="number"
                value={particleDuration}
                onChange={(e) => setParticleDuration(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
                min="200"
                max="2000"
                step="100"
              />
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Grow Effect</label>
              <input
                type="number"
                value={growEffect}
                onChange={(e) => setGrowEffect(parseFloat(e.target.value))}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
                min="0.8"
                max="2.0"
                step="0.1"
              />
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Flash Duration (ms)</label>
              <input
                type="number"
                value={flashDuration}
                onChange={(e) => setFlashDuration(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
                min="50"
                max="500"
                step="50"
              />
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Direction</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as "inward" | "outward")}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
              >
                <option value="inward">Inward (Gathering)</option>
                <option value="outward">Outward (Radiating)</option>
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Movement</label>
              <select
                value={movement}
                onChange={(e) => setMovement(e.target.value as "linear" | "spiraled")}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
              >
                <option value="linear">Linear</option>
                <option value="spiraled">Spiraled</option>
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1">Effect Text</label>
              <select
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-2"
              >
                <option value="">None</option>
                <option value="1st Attack is set">1st Attack is set</option>
                <option value="Counter Attack is set">Counter Attack is set</option>
                <option value="Crash is set">Crash is set</option>
                <option value="Revive is set">Revive is set</option>
                <option value="Eat-up HP is set">Eat-up HP is set</option>
              </select>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Custom text..."
                className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500 mb-3"
              />
            </div>
            <div className="mb-4">
              <button
                onClick={handleBrightEffect}
                className="w-full px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white font-bold rounded cursor-pointer transition-colors"
              >
                Bright Effect
              </button>
            </div>
          </>
        )}
      </fieldset>

      {/* Card Effects */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Card Effects</h3>
      <div className="mb-4">
        <button
          onClick={handleToggleHighlight}
          className="w-full px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          Toggle Highlight (Pulsing Glow)
        </button>
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Badge (Persistent)</label>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <button
            onClick={() => handleSetBadge("ok", 0)}
            className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            OK
          </button>
          <button
            onClick={() => handleSetBadge("half", 0)}
            className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/2
          </button>
          <button
            onClick={() => handleSetBadge("quarter", 0)}
            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/4
          </button>
        </div>
        <label className="block text-xs text-slate-400 mb-1 mt-3">Badge (2s Auto-hide)</label>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <button
            onClick={() => handleSetBadge("ok", 2000)}
            className="px-3 py-2 bg-green-500 hover:bg-green-600 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            OK
          </button>
          <button
            onClick={() => handleSetBadge("half", 2000)}
            className="px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/2
          </button>
          <button
            onClick={() => handleSetBadge("quarter", 2000)}
            className="px-3 py-2 bg-red-500 hover:bg-red-600 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/4
          </button>
        </div>
        <button
          onClick={() => handleSetBadge(null)}
          className="w-full px-3 py-2 bg-slate-600 hover:bg-slate-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
        >
          Hide Badge
        </button>
      </div>
      <div className="mb-4">
        <button
          onClick={handleToggleReflection}
          className="w-full px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          Toggle Reflection
        </button>
      </div>

      {/* Move + Flip Animations */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">
        Move + Flip Animations
        <span className="ml-2 text-xs text-blue-400">({currentLocation})</span>
      </h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-2">From Deck</label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleDeckToHand}
            disabled={currentLocation !== "deck"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "deck"
                ? "bg-green-600 hover:bg-green-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Hand
          </button>
          <button
            onClick={handleDeckToSupport}
            disabled={currentLocation !== "deck"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "deck"
                ? "bg-green-600 hover:bg-green-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Support
          </button>
          <button
            onClick={handleDeckToTrash}
            disabled={currentLocation !== "deck"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "deck"
                ? "bg-green-600 hover:bg-green-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Trash
          </button>
        </div>

        <label className="block text-xs text-slate-400 mb-2">From Hand</label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleHandToActive}
            disabled={currentLocation !== "hand"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "hand"
                ? "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Active
          </button>
          <button
            onClick={handleHandToDP}
            disabled={currentLocation !== "hand"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "hand"
                ? "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → DP
          </button>
          <button
            onClick={handleHandToSupport}
            disabled={currentLocation !== "hand"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "hand"
                ? "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Support
          </button>
          <button
            onClick={handleHandToTrash}
            disabled={currentLocation !== "hand"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "hand"
                ? "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Trash
          </button>
        </div>

        <label className="block text-xs text-slate-400 mb-2">From Trash</label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleTrashToDeck}
            disabled={currentLocation !== "trash"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "trash"
                ? "bg-orange-600 hover:bg-orange-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Deck
          </button>
        </div>

        <label className="block text-xs text-slate-400 mb-2">From DP</label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleDPToHand}
            disabled={currentLocation !== "dp"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "dp"
                ? "bg-yellow-600 hover:bg-yellow-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Hand
          </button>
          <button
            onClick={handleDPToTrash}
            disabled={currentLocation !== "dp"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "dp"
                ? "bg-yellow-600 hover:bg-yellow-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Trash
          </button>
        </div>

        <label className="block text-xs text-slate-400 mb-2">From Active</label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleActiveToHand}
            disabled={currentLocation !== "active"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "active"
                ? "bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Hand
          </button>
          <button
            onClick={handleActiveToTrash}
            disabled={currentLocation !== "active"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "active"
                ? "bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Trash
          </button>
        </div>

        <label className="block text-xs text-slate-400 mb-2">From Support</label>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleSupportToHand}
            disabled={currentLocation !== "support"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "support"
                ? "bg-pink-600 hover:bg-pink-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Hand
          </button>
          <button
            onClick={handleSupportToTrash}
            disabled={currentLocation !== "support"}
            className={`px-3 py-2 font-bold rounded transition-colors text-xs ${
              currentLocation === "support"
                ? "bg-pink-600 hover:bg-pink-700 text-white cursor-pointer"
                : "bg-slate-600 text-slate-400 cursor-not-allowed"
            }`}
          >
            → Trash
          </button>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-slate-700 p-3 rounded text-xs text-slate-300 mt-3">
        <strong className="text-slate-100">Position Reference:</strong>
        <br />
        • Hand: Center (640, 500)
        <br />
        • Active: (500, 350) - Above hand
        <br />
        • DP: (300, 350) - Above hand
        <br />
        • Support: (700, 350) - Above hand
        <br />
        • Deck: (200, 500)
        <br />
        • Trash: (200, 200)
      </div>
    </div>
  );
}
