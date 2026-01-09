import { create } from "zustand";

interface DebugState {
  // Card position & transform
  posX: number;
  posY: number;
  rotation: number;
  size: number;

  // Bright effect parameters
  particleCount: number;
  spawnRadius: number;
  particleDuration: number;
  growEffect: number;
  flashDuration: number;
  direction: "inward" | "outward";
  movement: "linear" | "spiraled";
  text: string;

  // Actions
  setPosX: (value: number) => void;
  setPosY: (value: number) => void;
  setRotation: (value: number) => void;
  setSize: (value: number) => void;
  setParticleCount: (value: number) => void;
  setSpawnRadius: (value: number) => void;
  setParticleDuration: (value: number) => void;
  setGrowEffect: (value: number) => void;
  setFlashDuration: (value: number) => void;
  setDirection: (value: "inward" | "outward") => void;
  setMovement: (value: "linear" | "spiraled") => void;
  setText: (value: string) => void;
}

export const useDebugStore = create<DebugState>((set) => ({
  // Initial values
  posX: 512,
  posY: 384,
  rotation: 0,
  size: 1,
  particleCount: 200,
  spawnRadius: 100,
  particleDuration: 500,
  growEffect: 1.0,
  flashDuration: 100,
  direction: "inward",
  movement: "linear",
  text: "1st Attack is set",

  // Actions
  setPosX: (value) => set({ posX: value }),
  setPosY: (value) => set({ posY: value }),
  setRotation: (value) => set({ rotation: value }),
  setSize: (value) => set({ size: value }),
  setParticleCount: (value) => set({ particleCount: value }),
  setSpawnRadius: (value) => set({ spawnRadius: value }),
  setParticleDuration: (value) => set({ particleDuration: value }),
  setGrowEffect: (value) => set({ growEffect: value }),
  setFlashDuration: (value) => set({ flashDuration: value }),
  setDirection: (value) => set({ direction: value }),
  setMovement: (value) => set({ movement: value }),
  setText: (value) => set({ text: value }),
}));
