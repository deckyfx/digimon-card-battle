import { t } from "elysia";
import { db, users } from "@src/db";
import { dbModel } from "@src/db/model";
import { eq } from "drizzle-orm";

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
  try {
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

    // Check if username already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (existingUser.length > 0) {
      return {
        success: false,
        message: "Username already exists",
      };
    }

    // Hash password
    const hashedPassword = await Bun.password.hash(password, {
      algorithm: "bcrypt",
      cost: 10,
    });

    // Insert new user
    const newUser = await db
      .insert(users)
      .values({
        username,
        password: hashedPassword,
      })
      .returning({
        id: users.id,
        username: users.username,
        createdAt: users.createdAt,
      });

    return {
      success: true,
      message: "Account created successfully",
      data: newUser[0],
    };
  } catch (error) {
    console.error("Signup error:", error);
    return {
      success: false,
      message: "An error occurred during signup",
    };
  }
};
