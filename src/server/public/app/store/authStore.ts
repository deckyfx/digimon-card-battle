import { create } from "zustand";
import type { User, Player } from "@db/schema";
import { Eden } from "@react-app/lib/api";
import { tryError } from "@utils/tryError";
import { tryEdenApi } from "@utils/tryEdenApi";

/**
 * Client-safe user type (excludes sensitive fields like password)
 */
export type ClientUser = Pick<User, "id" | "username" | "isAdmin" | "createdAt">;

/**
 * Auth store state
 */
interface AuthState {
  user: ClientUser | null;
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
  setAuth: (user: ClientUser, player: Player | null) => void;
}

/**
 * Auth store combining state and actions
 */
type AuthStore = AuthState & AuthActions;

/**
 * Fetch user data from /api/me using Eden Treaty
 */
async function fetchUserData(): Promise<{ user: ClientUser; player: Player | null }> {
  const [data, error] = await tryEdenApi(() => Eden.api.me.get());

  if (error) {
    throw new Error(error.message);
  }

  if (!data.success || !data.data) {
    throw new Error(data.message || "Not authenticated");
  }

  return {
    user: data.data.user as ClientUser,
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
    const [result, error] = await tryError(async () => {
      const { user, player } = await fetchUserData();
      set({ user, player, isLoading: false });
    });

    if (error) {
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
