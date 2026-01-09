import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Phaser from "phaser";
import { BattleBoardScene } from "./scenes/BattleBoardScene";
import { Card } from "./objects/Card";
import { DebugPanel } from "./components/DebugPanel";
import { useDebugStore } from "./store/debugStore";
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

  useEffect(() => {
    if (!gameContainerRef.current) return;

    // Phaser game configuration
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 1024,
      height: 768,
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

  const handleMove = () => {
    if (cardRef.current) {
      cardRef.current.move({ x: posX, y: posY }, rotation, size);
    }
  };

  const handleFlip = () => {
    if (cardRef.current) {
      cardRef.current.flip();
    }
  };

  const handleToDeck = () => {
    if (cardRef.current && gameRef.current) {
      const width = gameRef.current.config.width as number;
      const height = gameRef.current.config.height as number;
      const deckX = width / 2;
      const deckY = height - 100;

      cardRef.current.move({ x: deckX, y: deckY }, -90, 0.5);
      setPosX(deckX);
      setPosY(deckY);
      setRotation(-90);
      setSize(0.5);
    }
  };

  const handleToHand = () => {
    if (cardRef.current && gameRef.current) {
      const width = gameRef.current.config.width as number;
      const height = gameRef.current.config.height as number;
      const handX = width / 2;
      const handY = height / 2;

      cardRef.current.move({ x: handX, y: handY }, 0, 1);
      setPosX(handX);
      setPosY(handY);
      setRotation(0);
      setSize(1);
    }
  };

  const handleBrightEffect = () => {
    if (cardRef.current) {
      cardRef.current.brightEffect({
        particleCount,
        spawnRadius,
        particleDuration,
        growEffect,
        flashDuration,
        direction,
        movement,
        text,
      });
    }
  };

  const handleDebugPosition = () => {
    if (cardRef.current) {
      const matrix = cardRef.current.getWorldTransformMatrix();
      console.log("=== CARD POSITION DEBUG ===");
      console.log("Card.x:", cardRef.current.x);
      console.log("Card.y:", cardRef.current.y);
      console.log("World Transform Matrix tx:", matrix.tx);
      console.log("World Transform Matrix ty:", matrix.ty);
      console.log("Card width:", 120);
      console.log("Card height:", 180);
      console.log("========================");
    }
  };

  const handleToggleHighlight = () => {
    if (cardRef.current) {
      // Toggle highlight (simple demo - in real game this would be controlled by game state)
      const currentlyVisible = (cardRef.current as any).highlightBorder?.visible || false;
      cardRef.current.setHighlight(!currentlyVisible);
    }
  };

  const handleSetBadge = (type: "ok" | "half" | "quarter" | null, duration: number = 0) => {
    if (cardRef.current) {
      cardRef.current.setBadge(type, duration);
    }
  };

  const handleToggleReflection = () => {
    if (cardRef.current) {
      // Toggle reflection effect
      const isRunning = (cardRef.current as any).reflectionTimer !== undefined;
      if (isRunning) {
        cardRef.current.stopReflectionEffect();
      } else {
        cardRef.current.startReflectionEffect([2000, 5000]);
      }
    }
  };

  return (
    <div className="flex h-screen" style={{ background: "#1a1a2e" }}>
      {/* Game Canvas Container */}
      <div ref={gameContainerRef} className="flex-1 flex items-center justify-center" />

      {/* Debug Panel */}
      <DebugPanel
        onMove={handleMove}
        onFlip={handleFlip}
        onToDeck={handleToDeck}
        onToHand={handleToHand}
        onBrightEffect={handleBrightEffect}
        onDebugPosition={handleDebugPosition}
        onToggleHighlight={handleToggleHighlight}
        onSetBadge={handleSetBadge}
        onToggleReflection={handleToggleReflection}
      />
    </div>
  );
}

// Initialize React app
const rootElement = document.getElementById("root");
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(<App />);
}
