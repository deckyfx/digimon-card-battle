import { use, useEffect } from "react";
import { useAuthStore } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import type { AppError } from "@react-app/App";

/**
 * Infer response type from Eden API
 */
type MeResponse = Awaited<ReturnType<typeof Eden.api.me.get>>["data"];

/**
 * Create an authentication error with the authError flag
 */
function createAuthError(message: string): AppError {
  const error = new Error(message) as AppError;
  error.authError = true;
  return error;
}

/**
 * Fetch user data from /api/me using Eden Treaty
 * Returns a promise for React Suspense
 */
async function fetchUserData(): Promise<MeResponse> {
  const { data, error } = await Eden.api.me.get();

  if (error) {
    throw new Error("Failed to fetch user data");
  }

  if (!data) {
    throw new Error("No response data");
  }

  return data;
}

// Cache the promise to prevent refetching on re-renders
let userDataPromise: Promise<MeResponse> | null = null;

/**
 * Hook to fetch and initialize auth data with Suspense
 * Uses React Suspense for loading state and Zustand for state management
 *
 * @throws {Promise} When data is still loading (caught by Suspense boundary)
 * @throws {Error} When user is not authenticated or fetch fails
 */
export function useAuthData() {
  const setAuth = useAuthStore((state) => state.setAuth);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  // Initialize promise on first call
  if (!userDataPromise) {
    userDataPromise = fetchUserData();
  }

  // use() hook suspends the component until promise resolves
  const response = use(userDataPromise);

  // Type guard: response should never be null here since fetchUserData throws on null
  if (!response) {
    clearAuth();
    userDataPromise = null;
    throw createAuthError("No response data");
  }

  if (!response.success || !response.data) {
    // Clear auth state and cache on authentication failure
    clearAuth();
    userDataPromise = null;

    // Create a more user-friendly error with redirect information
    throw createAuthError(response.message || "Not authenticated");
  }

  // Extract data to satisfy TypeScript null checks
  const { user, player } = response.data;

  // Update Zustand store with fetched data
  useEffect(() => {
    setAuth(user, player);
  }, [setAuth, user, player]);
}

/**
 * Invalidate cached user data
 * Call this after signin/signout to refetch
 */
export function invalidateAuthData() {
  userDataPromise = null;
  useAuthStore.getState().clearAuth();
}
