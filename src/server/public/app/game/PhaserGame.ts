import Phaser from "phaser";
import { PreloadScene } from "./PreloadScene";
import { PreBattleScene } from "./PreBattleScene";
import { InBattleScene } from "./InBattleScene";
import { PostBattleScene } from "./PostBattleScene";

/**
 * Disable AudioContext to prevent errors when switching browser windows during development
 * Set to false when audio is needed in production
 */
const DISABLE_AUDIO_CONTEXT = true;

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
    audio: {
      noAudio: DISABLE_AUDIO_CONTEXT,
    },
  };

  const game = new Phaser.Game(config);
  console.log("Phaser game created with 4 scenes:", game);
  if (DISABLE_AUDIO_CONTEXT) {
    console.log("⚠️ Audio disabled (DISABLE_AUDIO_CONTEXT = true)");
  }

  return game;
}
