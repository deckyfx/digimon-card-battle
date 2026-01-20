import type { Cookie } from "elysia";
import type { JWT } from "@utils/isAuthenticated";
import type { LoggerPino } from "@src/server/utils/logixlysiaPino";

export type ElysiaDefaultCookie = Record<string, Cookie<unknown>>;

export type ElysiaAuthContext = {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
};

export type ElysiaPinoStore = {
  pino: LoggerPino;
};
