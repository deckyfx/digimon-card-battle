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
    // Network or request error - likely authentication issue
    throw createAuthError("Failed to fetch user data");
  }

  if (!data) {
    throw createAuthError("No response data");
  }

  // Check if API returned success: false (authentication failed)
  if (!data.success) {
    throw createAuthError(data.message || "Not authenticated");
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

  // Response should always be valid here since fetchUserData validates it
  // TypeScript doesn't know this, so we need to check for type safety
  if (!response || !response.success || !response.data) {
    // This should never happen since fetchUserData throws, but handle it for type safety
    clearAuth();
    userDataPromise = null;
    throw createAuthError("Invalid response data");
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
