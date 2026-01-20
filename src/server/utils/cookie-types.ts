import type { Cookie } from "elysia";
import type { ElysiaDefaultCookie } from "@serverTypes/index";

/**
 * Typed cookie with set method
 * Use this to cast Cookie<unknown> to a properly typed cookie
 */
export type TypedCookie<T = string> = Cookie<T> & {
  set: (options: {
    value: T;
    httpOnly?: boolean;
    maxAge?: number;
    path?: string;
    domain?: string;
    secure?: boolean;
    sameSite?: "strict" | "lax" | "none";
  }) => void;
};

/**
 * Helper to cast unknown cookie record to typed cookie record
 *
 * @example
 * const authCookie = castCookie<{ auth: string }>(cookie);
 * authCookie.auth.set({ value: "token", httpOnly: true });
 */
export function castCookie<T extends Record<string, unknown>>(
  cookie: ElysiaDefaultCookie,
): Record<keyof T, TypedCookie<T[keyof T]>> {
  return cookie as unknown as Record<keyof T, TypedCookie<T[keyof T]>>;
}
