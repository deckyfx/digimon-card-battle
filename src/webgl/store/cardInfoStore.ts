import { create } from "zustand";

/**
 * CardInfo State Interface
 * Stores CardInfo object state for debug panel synchronization
 */
interface CardInfoState {
  // Debug zone visualization
  zonesVisible: boolean;

  // Display mode (hidden, top, bottom)
  displayMode: "hidden" | "top" | "bottom";

  // Actions
  setZonesVisible: (visible: boolean) => void;
  setDisplayMode: (mode: "hidden" | "top" | "bottom") => void;

  // Reset state
  reset: () => void;
}

const initialState = {
  zonesVisible: false, // Debug zones hidden by default
  displayMode: "hidden" as "hidden" | "top" | "bottom", // Hidden by default, shows on card hover
};

export const useCardInfoStore = create<CardInfoState>((set) => ({
  ...initialState,

  // Debug zone visibility
  setZonesVisible: (visible) => set({ zonesVisible: visible }),

  // Display mode
  setDisplayMode: (mode) => set({ displayMode: mode }),

  // Reset
  reset: () => set(initialState),
}));
