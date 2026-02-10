import { t } from "elysia";
import { dbModel } from "@db/model";
import { UserStore } from "@dbstore/UserStore";
import { tryError } from "@utils/tryError";

const { users: userSchema } = dbModel.insert;

export const apiSignupSchema = {
  body: t.Object({
    username: userSchema.username,
    password: userSchema.password,
  }),
};

// Automatically infer type from schema
type PostBodyData = typeof apiSignupSchema.body.static;

/**
 * Signup handler - Creates new user account with hashed password
 */
export const apiSignup = async ({ body }: { body: PostBodyData }) => {
  const [result, error] = await tryError(async () => {
    const { username, password } = body;

    // Validate input
    if (!username || !password) {
      return {
        success: false,
        message: "Username and password are required",
      };
    }

    if (username.length < 3) {
      return {
        success: false,
        message: "Username must be at least 3 characters long",
      };
    }

    if (password.length < 8) {
      return {
        success: false,
        message: "Password must be at least 8 characters long",
      };
    }

    // Hash password
    const hashedPassword = await UserStore.hashPassword(password);

    // Create user and player using UserStore
    const { user, player } = await UserStore.createUser(
      username,
      hashedPassword,
      false, // isAdmin
    );

    return {
      success: true,
      message: "Account created successfully",
      data: {
        id: user.id,
        username: user.username,
        createdAt: user.createdAt,
        playerId: player.id,
      },
    };
  });

  if (error) {
    console.error("Signup error:", error);

    // Handle specific errors from UserStore
    if (error instanceof Error && error.message === "Username already exists") {
      return {
        success: false,
        message: error.message,
      };
    }

    return {
      success: false,
      message: "An error occurred during signup",
    };
  }

  return result;
};
