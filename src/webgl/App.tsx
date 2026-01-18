import Phaser from "phaser";

import { useEffect, useRef } from "react";

import { createRoot } from "react-dom/client";

import { PreloaderScene } from "./scenes/PreloaderScene";
import { BattleBoardScene } from "./scenes/BattleBoardScene";
import { CardDebugPanel } from "./components/CardDebugPanel";
import { BattleBoardDebugPanel } from "./components/BattleBoardDebugPanel";
import { CardInfoDebugPanel } from "./components/CardInfoDebugPanel";
import { SelectAttackDebugPanel } from "./components/SelectAttackDebugPanel";
import { AttackDebugPanel } from "./components/AttackDebugPanel";

import { DEBUG_CARD_OBJECT, DEBUG_BATTLEBOARD_OBJECT, DEBUG_CARDINFO_OBJECT, DEBUG_SELECT_ATTACK, DEBUG_ATTACK_OBJECT } from "./config";

import "./styles.css";

/**
 * WebGL Game App
 * Standalone React app for Phaser game with debug controls
 */
function App() {
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  // Initialize game
  useEffect(() => {
    if (!gameContainerRef.current) return;

    // Phaser game configuration
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 1280,
      height: 720,
      parent: gameContainerRef.current,
      backgroundColor: "#1a1a2e",
      physics: {
        default: "arcade",
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      // Start with PreloaderScene, it will transition to BattleBoardScene
      scene: [PreloaderScene, BattleBoardScene],
      scale: {
        mode: Phaser.Scale.NONE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
    };

    // Initialize game
    gameRef.current = new Phaser.Game(config);

    // Cleanup on unmount
    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  return (
    <div className="flex h-screen" style={{ background: "#1a1a2e" }}>
      {/* Game Canvas Container - 1280x720 (16:9 aspect ratio) */}
      <div id="game-canvas" ref={gameContainerRef} />

      {/* Conditional Debug Panels based on config */}
      {DEBUG_BATTLEBOARD_OBJECT && <BattleBoardDebugPanel />}

      {DEBUG_CARD_OBJECT && <CardDebugPanel />}

      {DEBUG_CARDINFO_OBJECT && <CardInfoDebugPanel />}

      {DEBUG_SELECT_ATTACK && <SelectAttackDebugPanel />}

      {DEBUG_ATTACK_OBJECT && <AttackDebugPanel />}
    </div>
  );
}

// Initialize React app
const rootElement = document.getElementById("root");
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(<App />);
}
