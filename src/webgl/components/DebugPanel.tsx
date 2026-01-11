import { useDebugStore } from "../store/debugStore";
import { EventBus } from "../EventBus";
import type { CardType, CardRank, CardIcon } from "../objects/Card";

interface DebugPanelProps {
  onFlip: () => void;
  onBrightEffect: () => void;
  onToggleHighlight: () => void;
  onSetBadge: (type: "ok" | "half" | "quarter" | null, duration?: number) => void;
  onToggleReflection: () => void;
}

/**
 * Debug Panel Component
 * Controls for manipulating the card in the game
 */
export function DebugPanel({
  onFlip,
  onBrightEffect,
  onToggleHighlight,
  onSetBadge,
  onToggleReflection,
}: DebugPanelProps) {
  const {
    posX,
    posY,
    cardId,
    cardType,
    cardRank,
    cardIcon,
    particleCount,
    spawnRadius,
    particleDuration,
    growEffect,
    flashDuration,
    direction,
    movement,
    text,
    setPosX,
    setPosY,
    setCardId,
    setCardType,
    setCardRank,
    setCardIcon,
    setParticleCount,
    setSpawnRadius,
    setParticleDuration,
    setGrowEffect,
    setFlashDuration,
    setDirection,
    setMovement,
    setText,
  } = useDebugStore();
  return (
    <div className="w-80 bg-slate-800 p-6 overflow-y-auto border-l-2 border-slate-700 text-white font-sans">
      <h2 className="mt-0 text-xl font-bold text-blue-400 border-b-2 border-slate-700 pb-3 mb-5">
        🎮 Debug Panel
      </h2>

      {/* Position Controls */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Position</h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">X Position</label>
        <input
          type="number"
          value={posX}
          onChange={(e) => setPosX(parseInt(e.target.value))}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        />
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Y Position</label>
        <input
          type="number"
          value={posY}
          onChange={(e) => setPosY(parseInt(e.target.value))}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Card Display State */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Display State (16:9 Dimensions)</h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Card State</label>
        <select
          onChange={(e) => {
            const state = e.target.value as "normal" | "stocked" | "pilled";
            console.log(`🟢 DebugPanel: Setting display state to "${state}"`);
            EventBus.emit("card:setDisplayState", { state, animate: true, duration: 300 });
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value="normal">Normal - 160x145 (Hand/Active)</option>
          <option value="stocked">Stocked - 80x73 (DP Slots)</option>
          <option value="pilled">Pilled - 60x96, -90° (Deck/Trash)</option>
        </select>
        <div className="mt-2 text-xs text-slate-500">
          <div>• Normal: Hand & Active Digimon</div>
          <div>• Stocked: DP slots</div>
          <div>• Pilled: Deck & Trash piles</div>
        </div>
      </div>

      {/* Card Properties */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Card Properties</h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Card ID</label>
        <input
          type="text"
          value={cardId}
          onChange={(e) => {
            const value = e.target.value;
            console.log(`🟢 DebugPanel: Setting cardId to "${value}"`);
            setCardId(value);
            // Emit to EventBus - Card will listen and update!
            EventBus.emit("card:setId", value);
          }}
          placeholder="e.g., 002"
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        />
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Card Type (Frame Border)</label>
        <select
          value={cardType}
          onChange={(e) => {
            const value = e.target.value as CardType;
            console.log(`🟢 DebugPanel: Setting cardType to "${value}"`);
            setCardType(value);
            EventBus.emit("card:setType", value);
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value="Fire">🔥 Fire</option>
          <option value="Ice">❄️ Ice</option>
          <option value="Nature">🌿 Nature</option>
          <option value="Darkness">🌑 Darkness</option>
          <option value="Rare">⭐ Rare</option>
          <option value="Option">⚙️ Option</option>
        </select>
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Card Rank (Top Left Badge)</label>
        <select
          value={cardRank}
          onChange={(e) => {
            const value = e.target.value as CardRank;
            console.log(`🟢 DebugPanel: Setting cardRank to "${value}"`);
            setCardRank(value);
            EventBus.emit("card:setRank", value);
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value="R">R (Rookie)</option>
          <option value="C">C (Champion)</option>
          <option value="U">U (Ultimate)</option>
          <option value="A">A (Armor)</option>
          <option value="Rp">Rp (Rookie Partner)</option>
          <option value="None">None (Hidden)</option>
        </select>
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Card Icon (Top Right Modifier)</label>
        <select
          value={cardIcon}
          onChange={(e) => {
            const value = e.target.value as CardIcon;
            console.log(`🟢 DebugPanel: Setting cardIcon to "${value}"`);
            setCardIcon(value);
            EventBus.emit("card:setIcon", value);
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value="Fire">🔥 Fire</option>
          <option value="Ice">❄️ Ice</option>
          <option value="Nature">🌿 Nature</option>
          <option value="Darkness">🌑 Darkness</option>
          <option value="Rare">⭐ Rare</option>
          <option value="Digivolve">🔄 Digivolve</option>
          <option value="Option">⚙️ Option</option>
          <option value="None">None (Hidden)</option>
        </select>
      </div>

      {/* Action Buttons */}
      <div className="mb-4">
        <button
          onClick={onFlip}
          className="w-full px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          Flip Card
        </button>
      </div>

      {/* Effects */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Effects</h3>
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
          onClick={onBrightEffect}
          className="w-full px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          Bright Effect
        </button>
      </div>

      {/* Card Effects */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Card Effects</h3>
      <div className="mb-4">
        <button
          onClick={onToggleHighlight}
          className="w-full px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          Toggle Highlight (Pulsing Glow)
        </button>
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Badge (Persistent)</label>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <button
            onClick={() => onSetBadge("ok", 0)}
            className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            OK
          </button>
          <button
            onClick={() => onSetBadge("half", 0)}
            className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/2
          </button>
          <button
            onClick={() => onSetBadge("quarter", 0)}
            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/4
          </button>
        </div>
        <label className="block text-xs text-slate-400 mb-1 mt-3">Badge (2s Auto-hide)</label>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <button
            onClick={() => onSetBadge("ok", 2000)}
            className="px-3 py-2 bg-green-500 hover:bg-green-600 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            OK
          </button>
          <button
            onClick={() => onSetBadge("half", 2000)}
            className="px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/2
          </button>
          <button
            onClick={() => onSetBadge("quarter", 2000)}
            className="px-3 py-2 bg-red-500 hover:bg-red-600 text-white font-bold rounded cursor-pointer transition-colors text-xs"
          >
            1/4
          </button>
        </div>
        <button
          onClick={() => onSetBadge(null)}
          className="w-full px-3 py-2 bg-slate-600 hover:bg-slate-700 text-white font-bold rounded cursor-pointer transition-colors text-xs"
        >
          Hide Badge
        </button>
      </div>
      <div className="mb-4">
        <button
          onClick={onToggleReflection}
          className="w-full px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          Toggle Reflection
        </button>
      </div>

      {/* Info Box */}
      <div className="bg-slate-700 p-3 rounded text-xs text-slate-300 mt-3">
        <strong className="text-slate-100">Deck → Hand Demo:</strong>
        <br />
        1. Click "To Deck" (half size, -90°)
        <br />
        2. Click "To Hand" (full size, 0°)
      </div>
    </div>
  );
}
