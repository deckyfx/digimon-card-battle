import Config from "@src/Config";

/**
 * Public app route handler - serves public React SPA index.html
 */
export const servePublicApp = () => {
  return Bun.file(`${Config.PUBLIC_DIST_PATH}index.html`);
};
