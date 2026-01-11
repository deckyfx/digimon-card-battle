import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Phaser from "phaser";
import { PreloaderScene } from "./scenes/PreloaderScene";
import { BattleBoardScene } from "./scenes/BattleBoardScene";
import { Card } from "./objects/Card";
import { DebugPanel } from "./components/DebugPanel";
import { BattleBoardDebugPanel } from "./components/BattleBoardDebugPanel";
import { useDebugStore } from "./store/debugStore";
import { EventBus } from "./EventBus";
import "./styles.css";

/**
 * WebGL Game App
 * Standalone React app for Phaser game with debug controls
 */
function App() {
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const cardRef = useRef<Card | null>(null);

  const {
    posX,
    posY,
    cardId,
    cardType,
    cardRank,
    cardIcon,
    setPosX,
    setPosY,
  } = useDebugStore();

  // Auto-move card when position changes
  useEffect(() => {
    console.log("🟣 [App] Position changed, emitting card:move");
    EventBus.emit("card:move", { x: posX, y: posY, rotation: 0, size: 1 });
  }, [posX, posY]);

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

    // Wait a bit for scene to initialize, then get card reference
    setTimeout(() => {
      const scene = gameRef.current?.scene.getScene("BattleBoardScene") as BattleBoardScene;
      if (scene && scene.demoCard) {
        cardRef.current = scene.demoCard;

        // Set initial state
        setPosX((config.width as number) / 2);
        setPosY((config.height as number) / 2);

        // Initialize card properties via EventBus
        console.log("[App] Card created, emitting initial properties via EventBus");
        EventBus.emit("card:setId", cardId);
        EventBus.emit("card:setType", cardType);
        EventBus.emit("card:setRank", cardRank);
        EventBus.emit("card:setIcon", cardIcon);
      }
    }, 100);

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
      <div
        ref={gameContainerRef}
        style={{ width: "1280px", height: "720px" }}
        className="flex-shrink-0"
      />

      {/* BattleBoard Debug Panel */}
      <BattleBoardDebugPanel />

      {/* Card Debug Panel */}
      {/* <DebugPanel
        onFlip={handleFlip}
        onBrightEffect={handleBrightEffect}
        onToggleHighlight={handleToggleHighlight}
        onSetBadge={handleSetBadge}
        onToggleReflection={handleToggleReflection}
      /> */}
    </div>
  );
}

// Initialize React app
const rootElement = document.getElementById("root");
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(<App />);
}
