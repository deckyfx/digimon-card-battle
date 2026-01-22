import Phaser from "phaser";
import { PreloadScene } from "./PreloadScene";
import { PreBattleScene } from "./PreBattleScene";
import { InBattleScene } from "./InBattleScene";
import { PostBattleScene } from "./PostBattleScene";

/**
 * Phaser game configuration for Battle Arena
 * Scene flow: PreloadScene → PreBattleScene → InBattleScene → PostBattleScene
 */
export function createPhaserGame(parent: string): Phaser.Game {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 1280,
    height: 720,
    parent,
    backgroundColor: "#1a1a2e",
    scene: [PreloadScene, PreBattleScene, InBattleScene, PostBattleScene],
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  };

  const game = new Phaser.Game(config);
  console.log("Phaser game created with 4 scenes:", game);

  return game;
}
