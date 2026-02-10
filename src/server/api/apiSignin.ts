import type { ElysiaDefaultCookie } from "@serverTypes/index";
import { t } from "elysia";
import { dbModel } from "@db/model";
import type { JWT } from "@utils/isAuthenticated";
import { castCookie } from "@utils/cookie-types";
import { UserStore } from "@dbstore/UserStore";
import { tryError } from "@utils/tryError";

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
}: {
  body: PostBodyData;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  const [result, error] = await tryError(async () => {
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
      console.warn({ username }, "Failed signin attempt - invalid credentials");
      return {
        success: false,
        message: "Invalid username or password",
      };
    }

    // Check if user is banned
    const userWithPlayer = await UserStore.getUserWithPlayer(user.id);
    if (userWithPlayer?.player.isBanned) {
      const bannedUntil = userWithPlayer.player.bannedUntil;
      const reason = userWithPlayer.player.bannedReason || "No reason provided";

      let banMessage = `Your account has been banned. Reason: ${reason}`;

      if (bannedUntil) {
        const untilDate =
          bannedUntil instanceof Date ? bannedUntil : new Date(bannedUntil);
        const now = new Date();

        if (untilDate > now) {
          banMessage += ` (Until: ${untilDate.toLocaleDateString()})`;
        } else {
          // Ban has expired but not yet cleared
          banMessage =
            "Your account ban has expired. Please contact an administrator.";
        }
      } else {
        banMessage += " (Permanent)";
      }

      console.warn("Banned user attempted to sign in", {
        userId: user.id,
        username,
      });
      return {
        success: false,
        message: banMessage,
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

    console.info({ userId: user.id, username }, "User signed in successfully");

    return {
      success: true,
      message: "Signin successful",
      data: {
        id: user.id,
        username: user.username,
      },
    };
  });

  if (error) {
    console.warn(
      "Signin error",
      body.username,
      error instanceof Error ? error.message : String(error),
    );
    return {
      success: false,
      message: "An error occurred during signin",
    };
  }

  return result;
};
