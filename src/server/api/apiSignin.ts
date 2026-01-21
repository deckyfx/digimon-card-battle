import type { ElysiaDefaultCookie, ElysiaPinoStore } from "@serverTypes/index";
import { t } from "elysia";
import { dbModel } from "@src/db/model";
import type { JWT } from "@utils/isAuthenticated";
import { castCookie } from "@utils/cookie-types";
import { UserStore } from "@dbstore/UserStore";

const { users: userSchema } = dbModel.insert;

export const apiSigninSchema = {
  body: t.Object({
    username: userSchema.username,
    password: userSchema.password,
  }),
};

// Automatically infer type from schema
type PostBodyData = typeof apiSigninSchema.body.static;

export const apiSignin = async ({
  body,
  jwt,
  cookie,
  store: { pino },
}: {
  body: PostBodyData;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
  store: ElysiaPinoStore;
}) => {
  try {
    const { username, password } = body;

    // Cast cookie to proper type for auth cookie
    const authCookie = castCookie<{ auth: string }>(cookie);

    // Validate input
    if (!username || !password) {
      return {
        success: false,
        message: "Username and password are required",
      };
    }

    // Verify credentials using UserStore
    const user = await UserStore.verifyCredentials(username, password);

    if (!user) {
      pino.warn({ username }, "Failed signin attempt - invalid credentials");
      return {
        success: false,
        message: "Invalid username or password",
      };
    }

    // Generate JWT token
    const token = await jwt.sign({
      id: user.id,
      username: user.username,
    });

    // Set httpOnly cookie
    if (authCookie.auth) {
      authCookie.auth.set({
        value: token,
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60, // 7 days
        path: "/",
      });
    }

    pino.info({ userId: user.id, username }, "User signed in successfully");

    return {
      success: true,
      message: "Signin successful",
      data: {
        id: user.id,
        username: user.username,
      },
    };
  } catch (error) {
    pino.error(
      {
        error: error instanceof Error ? error.message : String(error),
        username: body.username,
      },
      "Signin error",
    );
    return {
      success: false,
      message: "An error occurred during signin",
    };
  }
};
