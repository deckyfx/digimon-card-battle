import { use, useEffect } from "react";
import { useAuthStore } from "@react-app/store/authStore";
import type { MeResponse } from "@react-app/types/api";

/**
 * Fetch user data from /api/me
 * Returns a promise for React Suspense
 */
function fetchUserData(): Promise<MeResponse> {
  return fetch("/api/me", {
    credentials: "include",
  }).then((res) => {
    if (!res.ok) {
      throw new Error("Failed to fetch user data");
    }
    return res.json();
  });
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

  if (!response.success || !response.data) {
    // Clear auth state and cache on authentication failure
    clearAuth();
    userDataPromise = null;

    // Create a more user-friendly error with redirect information
    const error = new Error(response.message || "Not authenticated");
    (error as any).authError = true; // Mark as auth error for special handling
    throw error;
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
