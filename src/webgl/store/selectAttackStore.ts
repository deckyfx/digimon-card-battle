import { create } from "zustand";

/**
 * SelectAttack State Interface
 * Stores SelectAttack object state for debug panel synchronization
 */
interface SelectAttackState {
  // Debug zone visualization
  zonesVisible: boolean;

  // Display visibility for each player
  opponentVisible: boolean;
  playerVisible: boolean;

  // Actions
  setZonesVisible: (visible: boolean) => void;
  setOpponentVisible: (visible: boolean) => void;
  setPlayerVisible: (visible: boolean) => void;

  // Reset state
  reset: () => void;
}

const initialState = {
  zonesVisible: false, // Debug zones hidden by default
  opponentVisible: true, // Opponent panel visible by default
  playerVisible: true, // Player panel visible by default
};

export const useSelectAttackStore = create<SelectAttackState>((set) => ({
  ...initialState,

  // Debug zone visibility
  setZonesVisible: (visible) => set({ zonesVisible: visible }),

  // Opponent visibility
  setOpponentVisible: (visible) => set({ opponentVisible: visible }),

  // Player visibility
  setPlayerVisible: (visible) => set({ playerVisible: visible }),

  // Reset
  reset: () => set(initialState),
}));
