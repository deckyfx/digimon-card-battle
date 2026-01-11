import { create } from "zustand";
import type { CardType, CardRank, CardIcon } from "../objects/Card";

interface DebugState {
  // Card position
  posX: number;
  posY: number;

  // Card properties
  cardId: string;
  cardType: CardType;
  cardRank: CardRank;
  cardIcon: CardIcon;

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
  setCardId: (value: string) => void;
  setCardType: (value: CardType) => void;
  setCardRank: (value: CardRank) => void;
  setCardIcon: (value: CardIcon) => void;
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
  cardId: "002",
  cardType: "Fire",
  cardRank: "R",
  cardIcon: "Fire",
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
  setCardId: (value) => set({ cardId: value }),
  setCardType: (value) => set({ cardType: value }),
  setCardRank: (value) => set({ cardRank: value }),
  setCardIcon: (value) => set({ cardIcon: value }),
  setParticleCount: (value) => set({ particleCount: value }),
  setSpawnRadius: (value) => set({ spawnRadius: value }),
  setParticleDuration: (value) => set({ particleDuration: value }),
  setGrowEffect: (value) => set({ growEffect: value }),
  setFlashDuration: (value) => set({ flashDuration: value }),
  setDirection: (value) => set({ direction: value }),
  setMovement: (value) => set({ movement: value }),
  setText: (value) => set({ text: value }),
}));
