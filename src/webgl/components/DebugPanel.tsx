import { useDebugStore } from "../store/debugStore";
import { EventBus } from "../EventBus";
import { BorderColors, type CardType, type CardSpecialty } from "../objects/Card";

interface DebugPanelProps {
  onFlip: () => void;
  onToDeck: () => void;
  onToHand: () => void;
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
  onToDeck,
  onToHand,
  onBrightEffect,
  onToggleHighlight,
  onSetBadge,
  onToggleReflection,
}: DebugPanelProps) {
  const {
    posX,
    posY,
    rotation,
    size,
    cardId,
    cardType,
    cardSpecialty,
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
    setRotation,
    setSize,
    setCardId,
    setCardType,
    setCardSpecialty,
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

      {/* Rotation Control */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Rotation</h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Angle (degrees)</label>
        <select
          value={rotation}
          onChange={(e) => setRotation(parseInt(e.target.value))}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value={0}>0° (Normal)</option>
          <option value={90}>90° (Right)</option>
          <option value={-90}>-90° (Left)</option>
          <option value={180}>180° (Upside Down)</option>
        </select>
      </div>

      {/* Size Control */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Size</h3>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Scale</label>
        <select
          value={size}
          onChange={(e) => setSize(parseFloat(e.target.value))}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value={1}>1.0 (Full Size)</option>
          <option value={0.5}>0.5 (Half Size)</option>
          <option value={0.75}>0.75 (3/4 Size)</option>
          <option value={1.5}>1.5 (1.5x Size)</option>
        </select>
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
        <label className="block text-xs text-slate-400 mb-1">Card Type (Top Left)</label>
        <select
          value={cardType}
          onChange={(e) => {
            const value = e.target.value as CardType | "None";
            if (value === "None") {
              EventBus.emit("card:setTypeIconVisible", false);
            } else {
              setCardType(value);
              EventBus.emit("card:setType", value);
              EventBus.emit("card:setTypeIconVisible", true);
            }
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value="None">None (Hidden)</option>
          <option value="R">R (Rookie)</option>
          <option value="C">C (Champion)</option>
          <option value="U">U (Ultimate)</option>
          <option value="A">A (Armor)</option>
          <option value="Rp">Rp (Rookie Plus)</option>
          <option value="Up">Up (Digivolve Option)</option>
        </select>
      </div>
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Specialty Icon (Top Right)</label>
        <select
          value={cardSpecialty}
          onChange={(e) => {
            const value = e.target.value as CardSpecialty | "None";
            if (value === "None") {
              EventBus.emit("card:setSpecialtyIconVisible", false);
            } else {
              setCardSpecialty(value);
              EventBus.emit("card:setSpecialty", value);
              // Directly set icon path
              const iconPaths: Record<CardSpecialty, string> = {
                Fire: "assets/icons/specialty-fire.svg",
                Ice: "assets/icons/specialty-ice.svg",
                Nature: "assets/icons/specialty-nature.svg",
                Darkness: "assets/icons/specialty-darkness.svg",
                Rare: "assets/icons/specialty-rare.svg",
              };
              EventBus.emit("card:setSpecialtyIcon", iconPaths[value]);
              EventBus.emit("card:setSpecialtyIconVisible", true);
            }
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value="None">None (Hidden)</option>
          <option value="Fire">🔥 Fire</option>
          <option value="Ice">❄️ Ice</option>
          <option value="Nature">🌿 Nature</option>
          <option value="Darkness">🌑 Darkness</option>
          <option value="Rare">⭐ Rare</option>
        </select>
      </div>

      {/* Border Color Control */}
      <div className="mb-4">
        <label className="block text-xs text-slate-400 mb-1">Border Color</label>
        <select
          onChange={(e) => {
            const color = parseInt(e.target.value);
            EventBus.emit("card:setBorderColor", color);
          }}
          className="w-full px-3 py-2 bg-slate-700 border border-slate-600 text-white rounded focus:outline-none focus:border-blue-500"
        >
          <option value={BorderColors.Fire}>🔥 Fire (Red)</option>
          <option value={BorderColors.Ice}>❄️ Ice (Blue)</option>
          <option value={BorderColors.Nature}>🌿 Nature (Green)</option>
          <option value={BorderColors.Darkness}>🌑 Darkness (Dark Gray)</option>
          <option value={BorderColors.Rare}>⭐ Rare (Yellow)</option>
          <option value={BorderColors.Option}>⚙️ Option (Gray)</option>
          <option value={BorderColors.Digivolve}>✨ Digivolve (Gold)</option>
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

      {/* Quick Actions */}
      <h3 className="text-sm font-semibold text-slate-200 mt-5 mb-3">Quick Actions</h3>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <button
          onClick={onToDeck}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          To Deck
        </button>
        <button
          onClick={onToHand}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded cursor-pointer transition-colors"
        >
          To Hand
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
