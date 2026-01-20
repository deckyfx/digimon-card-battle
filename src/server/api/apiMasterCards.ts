import type { ElysiaDefaultCookie } from "@src/server/types";
import { t, type Cookie } from "elysia";
import { db, users, masterCards } from "@src/db";
import { eq } from "drizzle-orm";
import type { JWT } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";

/**
 * GET /api/master-cards - List all master cards
 * Admin only
 */
export const apiGetMasterCards = async ({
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

    // Get all master cards
    const allCards = await db.select().from(masterCards);

    return {
      success: true,
      message: "Master cards retrieved successfully",
      data: allCards,
    };
  } catch (error) {
    console.error("Get master cards error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * POST /api/master-cards - Create new master card
 * Admin only
 */
export const apiCreateMasterCardSchema = {
  body: t.Object({
    number: t.String(),
    type: t.String(),
    name: t.String(),
    level: t.Optional(t.String()),
    specialty: t.Optional(t.String()),
    hp: t.Optional(t.Number()),
    dpr: t.Optional(t.Number()),
    dpb: t.Optional(t.Number()),
    imgSrc: t.Optional(t.String()),
  }),
};

type CreateMasterCardBody = typeof apiCreateMasterCardSchema.body.static;

export const apiCreateMasterCard = async ({
  body,
  jwt,
  cookie,
}: {
  body: CreateMasterCardBody;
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

    // Insert new card
    const inserted = await db
      .insert(masterCards)
      .values({
        number: body.number,
        type: body.type,
        name: body.name,
        level: body.level || "",
        specialty: body.specialty || "",
        hp: body.hp || 0,
        dpr: body.dpr || 0,
        dpb: body.dpb || 0,
        imgSrc: body.imgSrc || "",
      })
      .returning();

    return {
      success: true,
      message: "Master card created successfully",
      data: inserted[0],
    };
  } catch (error) {
    console.error("Create master card error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * PUT /api/master-cards/:number - Update master card
 * Admin only
 */
export const apiUpdateMasterCardSchema = {
  body: t.Object({
    name: t.Optional(t.String()),
    type: t.Optional(t.String()),
    level: t.Optional(t.String()),
    specialty: t.Optional(t.String()),
    hp: t.Optional(t.Number()),
    dpr: t.Optional(t.Number()),
    dpb: t.Optional(t.Number()),
    imgSrc: t.Optional(t.String()),
  }),
  params: t.Object({
    number: t.String(),
  }),
};

type UpdateMasterCardBody = typeof apiUpdateMasterCardSchema.body.static;
type UpdateMasterCardParams = typeof apiUpdateMasterCardSchema.params.static;

export const apiUpdateMasterCard = async ({
  body,
  params,
  jwt,
  cookie,
}: {
  body: UpdateMasterCardBody;
  params: UpdateMasterCardParams;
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

    // Update card
    const updated = await db
      .update(masterCards)
      .set({
        ...(body.name && { name: body.name }),
        ...(body.type && { type: body.type }),
        ...(body.level !== undefined && { level: body.level }),
        ...(body.specialty !== undefined && { specialty: body.specialty }),
        ...(body.hp !== undefined && { hp: body.hp }),
        ...(body.dpr !== undefined && { dpr: body.dpr }),
        ...(body.dpb !== undefined && { dpb: body.dpb }),
        ...(body.imgSrc !== undefined && { imgSrc: body.imgSrc }),
      })
      .where(eq(masterCards.number, params.number))
      .returning();

    if (!updated[0]) {
      return { success: false, message: "Master card not found", data: null };
    }

    return {
      success: true,
      message: "Master card updated successfully",
      data: updated[0],
    };
  } catch (error) {
    console.error("Update master card error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * DELETE /api/master-cards/:number - Delete master card
 * Admin only
 */
export const apiDeleteMasterCardSchema = {
  params: t.Object({
    number: t.String(),
  }),
};

type DeleteMasterCardParams = typeof apiDeleteMasterCardSchema.params.static;

export const apiDeleteMasterCard = async ({
  params,
  jwt,
  cookie,
}: {
  params: DeleteMasterCardParams;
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

    // Delete card
    const deleted = await db
      .delete(masterCards)
      .where(eq(masterCards.number, params.number))
      .returning({ number: masterCards.number });

    if (!deleted[0]) {
      return { success: false, message: "Master card not found", data: null };
    }

    return {
      success: true,
      message: "Master card deleted successfully",
      data: deleted[0],
    };
  } catch (error) {
    console.error("Delete master card error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};
