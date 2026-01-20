import type { Cookie } from "elysia";
import type { JWT } from "../utils/isAuthenticated";

export type ElysiaDefaultCookie = Record<string, Cookie<unknown>>;

export type ElysiaAuthContext = {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
};
