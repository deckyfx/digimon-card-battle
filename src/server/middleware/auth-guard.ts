import type { Context } from "elysia";

/**
 * Auth guard middleware
 * Checks if user is authenticated before allowing access to protected routes
 *
 * TODO: Implement with @elysiajs/jwt plugin
 * - Verify JWT token from cookie
 * - Return 401 if not authenticated
 * - Redirect to /signin if not authenticated
 */
export const authGuard = ({ redirect, cookie }: Context) => {
  // TODO: Implement JWT verification
  // const token = cookie.auth?.value;
  // if (!token) {
  //   return redirect("/signin");
  // }

  // For now, allow all requests (no auth implemented yet)
  console.log("Auth guard: Allowing request (auth not implemented yet)");
};

/**
 * Helper to check if user is authenticated
 * Returns user data if authenticated, null otherwise
 */
export const isAuthenticated = async (context: Context): Promise<any | null> => {
  // TODO: Implement JWT verification
  // const token = context.cookie.auth?.value;
  // if (!token) return null;
  //
  // const profile = await jwt.verify(token);
  // return profile;

  return null;
};
