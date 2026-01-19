import Config from "@src/Config";

/**
 * Frontend route handler - serves React SPA index.html
 */
export const serveFrontend = () => {
  return Bun.file(`${Config.FRONTEND_DIST_PATH}index.html`);
};
