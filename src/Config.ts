/**
 * Configuration singleton class
 * Reads configuration from process.env and provides type-safe access
 */
class Config {
  private static instance: Config;

  public readonly PORT: number;
  public readonly FRONTEND_DIST_PATH: string;
  public readonly FRONTEND_ROUTE: string;
  public readonly PUBLIC_DIST_PATH: string;
  public readonly PUBLIC_ROUTE: string;
  public readonly ASSETS_DIR_PATH: string;
  public readonly ASSETS_ROUTE: string;
  public readonly JWT_SECRET: string;

  private constructor() {
    // Parse environment variables with defaults
    this.PORT = parseInt(process.env.PORT || "10020", 10);
    this.FRONTEND_DIST_PATH = process.env.FRONTEND_DIST_PATH || "src/server/public/";
    this.FRONTEND_ROUTE = process.env.FRONTEND_ROUTE || "/game";
    this.PUBLIC_DIST_PATH = process.env.PUBLIC_DIST_PATH || "src/server/public-app/";
    this.PUBLIC_ROUTE = process.env.PUBLIC_ROUTE || "/u";
    this.ASSETS_DIR_PATH = process.env.ASSETS_DIR_PATH || "src/server/public";
    this.ASSETS_ROUTE = process.env.ASSETS_ROUTE || "/assets";
    this.JWT_SECRET = process.env.JWT_SECRET || "change-this-secret-in-production";
  }

  /**
   * Get the singleton instance
   */
  public static getInstance(): Config {
    if (!Config.instance) {
      Config.instance = new Config();
    }
    return Config.instance;
  }
}

// Export singleton instance
export default Config.getInstance();
