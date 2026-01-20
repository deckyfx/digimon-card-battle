import type { ElysiaDefaultCookie } from "@serverTypes/index";
import { t } from "elysia";
import { db, users } from "@src/db";
import { dbModel } from "@src/db/model";
import { eq } from "drizzle-orm";
import type { JWT } from "@utils/isAuthenticated";
import { castCookie } from "@utils/cookie-types";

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

    // Look up user in database
    const userResult = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (userResult.length === 0) {
      return {
        success: false,
        message: "Invalid username or password",
      };
    }

    const user = userResult[0];
    if (!user) {
      return {
        success: false,
        message: "Invalid username or password",
      };
    }

    // Verify password
    const isPasswordValid = await Bun.password.verify(password, user.password);

    if (!isPasswordValid) {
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

    return {
      success: true,
      message: "Signin successful",
      data: {
        id: user.id,
        username: user.username,
      },
    };
  } catch (error) {
    console.error("Signin error:", error);
    return {
      success: false,
      message: "An error occurred during signin",
    };
  }
};
