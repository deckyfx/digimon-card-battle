import { t, type Static } from "elysia";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import { PlayerPartnerStore } from "@dbstore/PlayerPartnerStore";
import { tryError } from "@utils/tryError";

/**
 * All schemas for partner endpoints
 */
export const apiPartnersSchemas = {
  getPlayerPartners: {
    params: t.Object({
      playerId: t.String(),
    }),
  },
  getPartner: {
    params: t.Object({
      id: t.String(),
    }),
  },
  registerPartner: {
    body: t.Object({
      playerId: t.String(),
      cardId: t.String(),
      slotIndex: t.Number({ minimum: 0, maximum: 2 }),
    }),
  },
  setActiveArmor: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      armorId: t.Union([t.String(), t.Null()]),
    }),
  },
  addPartnerExp: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      amount: t.Number({ minimum: 1 }),
    }),
  },
  deletePartner: {
    params: t.Object({
      id: t.String(),
    }),
  },
  registerArmor: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      armorId: t.String(),
    }),
  },
  updateStatCorrections: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      hpCorrection: t.Optional(t.Number()),
      circlePowerCorrection: t.Optional(t.Number()),
      trianglePowerCorrection: t.Optional(t.Number()),
      crossPowerCorrection: t.Optional(t.Number()),
      dpBonusCorrection: t.Optional(t.Number()),
    }),
  },
  updateEffectOverrides: {
    params: t.Object({
      id: t.String(),
    }),
    body: t.Object({
      crossEffectOverride: t.Optional(t.Union([t.String(), t.Null()])),
      crossEffectSpeedOverride: t.Optional(t.Union([t.Number(), t.Null()])),
      supportEffectOverride: t.Optional(t.Union([t.String(), t.Null()])),
      supportEffectSpeedOverride: t.Optional(t.Union([t.Number(), t.Null()])),
    }),
  },
  getAvailablePartners: {
    params: t.Object({
      playerId: t.String(),
    }),
  },
};

/**
 * Type declarations from schemas
 */
type GetPlayerPartnersParams = Static<typeof apiPartnersSchemas.getPlayerPartners.params>;
type GetPartnerParams = Static<typeof apiPartnersSchemas.getPartner.params>;
type RegisterPartnerBody = Static<typeof apiPartnersSchemas.registerPartner.body>;
type SetActiveArmorParams = Static<typeof apiPartnersSchemas.setActiveArmor.params>;
type SetActiveArmorBody = Static<typeof apiPartnersSchemas.setActiveArmor.body>;
type AddPartnerExpParams = Static<typeof apiPartnersSchemas.addPartnerExp.params>;
type AddPartnerExpBody = Static<typeof apiPartnersSchemas.addPartnerExp.body>;
type DeletePartnerParams = Static<typeof apiPartnersSchemas.deletePartner.params>;
type RegisterArmorParams = Static<typeof apiPartnersSchemas.registerArmor.params>;
type RegisterArmorBody = Static<typeof apiPartnersSchemas.registerArmor.body>;
type UpdateStatCorrectionsParams = Static<typeof apiPartnersSchemas.updateStatCorrections.params>;
type UpdateStatCorrectionsBody = Static<typeof apiPartnersSchemas.updateStatCorrections.body>;
type UpdateEffectOverridesParams = Static<typeof apiPartnersSchemas.updateEffectOverrides.params>;
type UpdateEffectOverridesBody = Static<typeof apiPartnersSchemas.updateEffectOverrides.body>;
type GetAvailablePartnersParams = Static<typeof apiPartnersSchemas.getAvailablePartners.params>;

/**
 * Get all partners for a player
 */
export const apiGetPlayerPartners = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetPlayerPartnersParams }) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partners = await PlayerPartnerStore.getPlayerPartners(params.playerId);

    return {
      success: true,
      message: "Partners retrieved successfully",
      data: partners,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to get partners",
      data: null,
    };
  }

  return result;
};

/**
 * Get single partner by ID
 */
export const apiGetPartner = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetPartnerParams }) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partner = await PlayerPartnerStore.getPartner(params.id);

    if (!partner) {
      return {
        success: false,
        message: "Partner not found",
        data: null,
      };
    }

    return {
      success: true,
      message: "Partner retrieved successfully",
      data: partner,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to get partner",
      data: null,
    };
  }

  return result;
};

/**
 * Register a new partner (Admin only)
 */
export const apiRegisterPartner = async ({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: RegisterPartnerBody }) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partner = await PlayerPartnerStore.registerPartner({
      playerId: body.playerId,
      cardId: body.cardId,
      slotIndex: body.slotIndex,
    });

    return {
      success: true,
      message: "Partner registered successfully",
      data: partner,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to register partner",
      data: null,
    };
  }

  return result;
};

/**
 * Set active armor for a partner
 */
export const apiSetActiveArmor = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: SetActiveArmorParams;
  body: SetActiveArmorBody;
}) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partner = await PlayerPartnerStore.setActiveArmor(params.id, body.armorId);

    return {
      success: true,
      message: "Active armor updated successfully",
      data: partner,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to set active armor",
      data: null,
    };
  }

  return result;
};

/**
 * Add experience to partner (Admin/Debug endpoint)
 */
export const apiAddPartnerExp = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: AddPartnerExpParams;
  body: AddPartnerExpBody;
}) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const expResult = await PlayerPartnerStore.addExperience(params.id, body.amount);

    return {
      success: true,
      message: expResult.levelsGained > 0
        ? `Partner gained ${expResult.levelsGained} level(s)!`
        : "Experience added",
      data: expResult,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to add experience",
      data: null,
    };
  }

  return result;
};

/**
 * Delete a partner (Admin only)
 */
export const apiDeletePartner = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: DeletePartnerParams }) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    await PlayerPartnerStore.deletePartner(params.id);

    return {
      success: true,
      message: "Partner deleted successfully",
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete partner",
    };
  }

  return result;
};

/**
 * Register/unlock an armor for a partner (Admin only)
 */
export const apiRegisterArmor = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: RegisterArmorParams;
  body: RegisterArmorBody;
}) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partner = await PlayerPartnerStore.registerArmor(params.id, body.armorId);

    return {
      success: true,
      message: "Armor registered successfully",
      data: partner,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to register armor",
      data: null,
    };
  }

  return result;
};

/**
 * Update partner stat corrections (Admin only)
 */
export const apiUpdateStatCorrections = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: UpdateStatCorrectionsParams;
  body: UpdateStatCorrectionsBody;
}) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partner = await PlayerPartnerStore.updateStatCorrections(params.id, body);

    return {
      success: true,
      message: "Stat corrections updated successfully",
      data: partner,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update stat corrections",
      data: null,
    };
  }

  return result;
};

/**
 * Update partner effect overrides (Admin only)
 */
export const apiUpdateEffectOverrides = async ({
  jwt,
  cookie,
  params,
  body,
}: ElysiaAuthContext & {
  params: UpdateEffectOverridesParams;
  body: UpdateEffectOverridesBody;
}) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partner = await PlayerPartnerStore.updateEffectOverrides(params.id, body);

    return {
      success: true,
      message: "Effect overrides updated successfully",
      data: partner,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update effect overrides",
      data: null,
    };
  }

  return result;
};

/**
 * Get available partners for registration
 */
export const apiGetAvailablePartners = async ({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetAvailablePartnersParams }) => {
  const [result, error] = await tryError(async () => {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      throw new UnauthorizedError("Please sign in to continue");
    }

    const partners = await PlayerPartnerStore.getAvailablePartners(params.playerId);

    return {
      success: true,
      message: "Available partners retrieved successfully",
      data: partners,
    };
  });

  if (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to get available partners",
      data: null,
    };
  }

  return result;
};
