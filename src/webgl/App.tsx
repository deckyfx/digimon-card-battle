import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Phaser from "phaser";
import { BattleBoardScene } from "./scenes/BattleBoardScene";
import { Card } from "./objects/Card";
import { DebugPanel } from "./components/DebugPanel";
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
  } = useDebugStore();

  // Auto-move card when position/rotation/size changes
  useEffect(() => {
    console.log("🟣 [App] Position/rotation/size changed, emitting card:move");
    EventBus.emit("card:move", { x: posX, y: posY, rotation, size });
  }, [posX, posY, rotation, size]);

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
      scene: [BattleBoardScene],
      scale: {
        mode: Phaser.Scale.NONE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
    };

    // Initialize game
    gameRef.current = new Phaser.Game(config);

    // Wait a bit for scene to initialize, then get card reference
    // setTimeout(() => {
    //   const scene = gameRef.current?.scene.getScene("BattleBoardScene") as BattleBoardScene;
    //   if (scene && scene.demoCard) {
    //     cardRef.current = scene.demoCard;

    //     // Set initial state
    //     setPosX((config.width as number) / 2);
    //     setPosY((config.height as number) / 2);

    //     // Initialize card properties via EventBus
    //     console.log("[App] Card created, emitting initial properties via EventBus");
    //     EventBus.emit("card:setId", cardId);
    //     EventBus.emit("card:setType", cardType);
    //     EventBus.emit("card:setSpecialty", cardSpecialty);
    //   }
    // }, 100);

    // Cleanup on unmount
    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  const handleFlip = () => {
    console.log("🟣 [App] handleFlip called, emitting card:flip");
    EventBus.emit("card:flip", undefined);
  };

  const handleToDeck = () => {
    if (gameRef.current) {
      const width = gameRef.current.config.width as number;
      const height = gameRef.current.config.height as number;
      const deckX = width / 2;
      const deckY = height - 100;

      console.log("🟣 [App] handleToDeck called, emitting card:move");
      EventBus.emit("card:move", { x: deckX, y: deckY, rotation: -90, size: 0.5 });

      setPosX(deckX);
      setPosY(deckY);
      setRotation(-90);
      setSize(0.5);
    }
  };

  const handleToHand = () => {
    if (gameRef.current) {
      const width = gameRef.current.config.width as number;
      const height = gameRef.current.config.height as number;
      const handX = width / 2;
      const handY = height / 2;

      console.log("🟣 [App] handleToHand called, emitting card:move");
      EventBus.emit("card:move", { x: handX, y: handY, rotation: 0, size: 1 });

      setPosX(handX);
      setPosY(handY);
      setRotation(0);
      setSize(1);
    }
  };

  const handleBrightEffect = () => {
    console.log("🟣 [App] handleBrightEffect called");
    EventBus.emit("card:brightEffect", {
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
    console.log("🟣 [App] handleToggleHighlight called");
    EventBus.emit("card:toggleHighlight", undefined);
  };

  const handleSetBadge = (type: "ok" | "half" | "quarter" | null, duration: number = 0) => {
    console.log("🟣 [App] handleSetBadge called:", type, duration);
    EventBus.emit("card:setBadge", { type, duration });
  };

  const handleToggleReflection = () => {
    console.log("🟣 [App] handleToggleReflection called");
    EventBus.emit("card:toggleReflection", undefined);
  };

  return (
    <div className="flex h-screen" style={{ background: "#1a1a2e" }}>
      {/* Game Canvas Container - 1280x720 (16:9 aspect ratio) */}
      <div
        ref={gameContainerRef}
        style={{ width: "1280px", height: "720px" }}
        className="flex-shrink-0"
      />

      {/* Debug Panel - Hidden for now */}
      {/* <DebugPanel
        onFlip={handleFlip}
        onToDeck={handleToDeck}
        onToHand={handleToHand}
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
