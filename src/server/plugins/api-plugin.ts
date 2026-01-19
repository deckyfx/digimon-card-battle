import { Elysia, t } from "elysia";
import { eq } from "drizzle-orm";

import { db, users } from "@src/db";
import { setupElysiaJWT } from "../utils/isAuthenticated";

/**
 * API routes plugin
 * Handles authentication and game API endpoints
 *
 * Note: Expects JWT plugin decorations (jwt, cookie) from parent Elysia instance
 */

export const apiRoutePlugin = new Elysia({ prefix: "/api" })
  .use(setupElysiaJWT)
  .post(
    "/signup",
    async ({ body }) => {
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
    },
    {
      body: t.Object({
        username: t.String(),
        password: t.String(),
      }),
    },
  )
  .post(
    "/signin",
    async ({ body, ...context }) => {
      // Extract JWT decorations from parent Elysia instance
      const jwt = (context as any).jwt;
      const cookie = (context as any).cookie;

      try {
        const { username, password } = body;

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
        const isPasswordValid = await Bun.password.verify(
          password,
          user.password,
        );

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
        cookie.auth.set({
          value: token,
          httpOnly: true,
          maxAge: 7 * 24 * 60 * 60, // 7 days
          path: "/",
        });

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
    },
    {
      body: t.Object({
        username: t.String(),
        password: t.String(),
      }),
    },
  );
