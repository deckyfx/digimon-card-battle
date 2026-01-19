import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { jwt } from "@elysiajs/jwt";
import Config from "@src/Config";

export const setupElysiaJWT = new Elysia({ name: "setup" }).use(
  jwt({
    name: "jwt",
    secret: Config.JWT_SECRET,
  }),
);

export type JWT = typeof setupElysiaJWT.decorator.jwt;

/**
 * Helper to check if user is authenticated
 * Returns user data if authenticated, null otherwise
 */
export const isAuthenticated = async (
  jwt: JWT,
  token?: string,
): Promise<any | null> => {
  try {
    if (!token) {
      return null;
    }

    const profile = await jwt.verify(token);
    return profile || null;
  } catch (error) {
    console.error("Auth verification error:", error);
    return null;
  }
};
