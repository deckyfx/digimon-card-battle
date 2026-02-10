import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import Config from "@src/Config";
import { tryError } from "@utils/tryError";

/**
 * JWT payload schema using TypeBox
 * Defines the structure of data stored in the token
 */
const jwtPayloadSchema = t.Object({
  id: t.Number(),
  username: t.String(),
});

/**
 * JWT payload type - inferred from schema
 * Single source of truth for JWT structure
 */
export type JWTPayload = typeof jwtPayloadSchema.static;

export const ElysiaJWT = new Elysia({ name: "setup" }).use(
  jwt({
    name: "jwt",
    secret: Config.JWT_SECRET,
    schema: jwtPayloadSchema,
  }),
);

export type JWT = typeof ElysiaJWT.decorator.jwt;

/**
 * Helper to check if user is authenticated
 * Returns user data if authenticated, null otherwise
 */
export const isAuthenticated = async (
  jwt: JWT,
  token?: string,
): Promise<JWTPayload | null> => {
  const [result, error] = await tryError(async () => {
    if (!token) {
      return null;
    }

    const profile = (await jwt.verify(token)) as JWTPayload | false;

    // jwt.verify returns undefined/false if verification fails, or the payload if successful
    if (!profile) {
      return null;
    }

    // TypeBox schema validation ensures profile matches JWTPayload structure
    return profile;
  });

  if (error) {
    console.error("Auth verification error:", error);
    return null;
  }

  return result;
};
