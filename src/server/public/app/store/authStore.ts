import { create } from "zustand";
import type { User, Player, MeResponse } from "@react-app/types/api";

/**
 * Auth store state
 */
interface AuthState {
  user: User | null;
  player: Player | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * Auth store actions
 */
interface AuthActions {
  fetchAuthData: () => Promise<void>;
  clearAuth: () => void;
  setAuth: (user: User, player: Player | null) => void;
}

/**
 * Auth store combining state and actions
 */
type AuthStore = AuthState & AuthActions;

/**
 * Fetch user data from /api/me
 */
async function fetchUserData(): Promise<{ user: User; player: Player | null }> {
  const response = await fetch("/api/me", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch user data");
  }

  const data: MeResponse = await response.json();

  if (!data.success || !data.data) {
    throw new Error(data.message || "Not authenticated");
  }

  return {
    user: data.data.user,
    player: data.data.player,
  };
}

/**
 * Zustand auth store
 * Manages user authentication state
 */
export const useAuthStore = create<AuthStore>((set) => ({
  // Initial state
  user: null,
  player: null,
  isLoading: false,
  error: null,

  // Actions
  fetchAuthData: async () => {
    set({ isLoading: true, error: null });
    try {
      const { user, player } = await fetchUserData();
      set({ user, player, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Authentication failed",
        isLoading: false,
      });
    }
  },

  clearAuth: () => {
    set({ user: null, player: null, error: null });
  },

  setAuth: (user, player) => {
    set({ user, player, error: null });
  },
}));

/**
 * Computed selector: check if user is admin
 */
export const useIsAdmin = () => useAuthStore((state) => state.user?.isAdmin ?? false);

/**
 * Computed selector: get user data
 */
export const useUser = () => useAuthStore((state) => state.user);

/**
 * Computed selector: get player data
 */
export const usePlayer = () => useAuthStore((state) => state.player);
