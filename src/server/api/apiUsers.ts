import type { ElysiaDefaultCookie } from "@src/server/types";
import { t, type Cookie } from "elysia";
import { db, users } from "@src/db";
import { eq } from "drizzle-orm";
import type { JWT } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";

/**
 * GET /api/users - List all users
 * Admin only
 */
export const apiGetUsers = async ({
  jwt,
  cookie,
}: {
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Check if user is admin
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0] || !user[0].isAdmin) {
      return { success: false, message: "Not authorized", data: null };
    }

    // Get all users (without password)
    const allUsers = await db
      .select({
        id: users.id,
        username: users.username,
        isAdmin: users.isAdmin,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users);

    return {
      success: true,
      message: "Users retrieved successfully",
      data: allUsers,
    };
  } catch (error) {
    console.error("Get users error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * PUT /api/users/:id - Update user
 * Admin only
 */
export const apiUpdateUserSchema = {
  body: t.Object({
    username: t.Optional(t.String()),
    isAdmin: t.Optional(t.Boolean()),
  }),
  params: t.Object({
    id: t.String(),
  }),
};

type UpdateUserBody = typeof apiUpdateUserSchema.body.static;
type UpdateUserParams = typeof apiUpdateUserSchema.params.static;

export const apiUpdateUser = async ({
  body,
  params,
  jwt,
  cookie,
}: {
  body: UpdateUserBody;
  params: UpdateUserParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Check if user is admin
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0] || !user[0].isAdmin) {
      return { success: false, message: "Not authorized", data: null };
    }

    const userId = parseInt(params.id);
    if (isNaN(userId)) {
      return { success: false, message: "Invalid user ID", data: null };
    }

    // Update user
    const updated = await db
      .update(users)
      .set({
        ...(body.username && { username: body.username }),
        ...(body.isAdmin !== undefined && { isAdmin: body.isAdmin }),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        username: users.username,
        isAdmin: users.isAdmin,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      });

    if (!updated[0]) {
      return { success: false, message: "User not found", data: null };
    }

    return {
      success: true,
      message: "User updated successfully",
      data: updated[0],
    };
  } catch (error) {
    console.error("Update user error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * DELETE /api/users/:id - Delete user
 * Admin only - cascade deletes player
 */
export const apiDeleteUserSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

type DeleteUserParams = typeof apiDeleteUserSchema.params.static;

export const apiDeleteUser = async ({
  params,
  jwt,
  cookie,
}: {
  params: DeleteUserParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);

    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Check if user is admin
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, authUser.id))
      .limit(1);

    if (!user[0] || !user[0].isAdmin) {
      return { success: false, message: "Not authorized", data: null };
    }

    const userId = parseInt(params.id);
    if (isNaN(userId)) {
      return { success: false, message: "Invalid user ID", data: null };
    }

    // Prevent self-deletion
    if (userId === authUser.id) {
      return { success: false, message: "Cannot delete your own account", data: null };
    }

    // Delete user (cascade will delete player)
    const deleted = await db
      .delete(users)
      .where(eq(users.id, userId))
      .returning({ id: users.id });

    if (!deleted[0]) {
      return { success: false, message: "User not found", data: null };
    }

    return {
      success: true,
      message: "User deleted successfully",
      data: deleted[0],
    };
  } catch (error) {
    console.error("Delete user error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};
