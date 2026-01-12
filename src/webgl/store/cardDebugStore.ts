import { create } from "zustand";

interface DebugState {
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
  setParticleCount: (value: number) => void;
  setSpawnRadius: (value: number) => void;
  setParticleDuration: (value: number) => void;
  setGrowEffect: (value: number) => void;
  setFlashDuration: (value: number) => void;
  setDirection: (value: "inward" | "outward") => void;
  setMovement: (value: "linear" | "spiraled") => void;
  setText: (value: string) => void;
}

export const useCardDebugStore = create<DebugState>((set) => ({
  // Initial values
  particleCount: 200,
  spawnRadius: 100,
  particleDuration: 500,
  growEffect: 1.0,
  flashDuration: 100,
  direction: "inward",
  movement: "linear",
  text: "1st Attack is set",

  // Actions
  setParticleCount: (value) => set({ particleCount: value }),
  setSpawnRadius: (value) => set({ spawnRadius: value }),
  setParticleDuration: (value) => set({ particleDuration: value }),
  setGrowEffect: (value) => set({ growEffect: value }),
  setFlashDuration: (value) => set({ flashDuration: value }),
  setDirection: (value) => set({ direction: value }),
  setMovement: (value) => set({ movement: value }),
  setText: (value) => set({ text: value }),
}));
