import type { CapacitorConfig } from "@capacitor/cli";

/**
 * By default, Capacitor loads the files bundled in `webDir`.
 * Set CAPACITOR_SERVER_URL only when intentionally building a remotely hosted shell.
 */
const serverUrl = process.env.CAPACITOR_SERVER_URL;

const config: CapacitorConfig = {
  appId: "app.makeyourworld.mobile",
  appName: "Make Your World",
  webDir: "dist",
  ...(serverUrl
    ? {
        server: {
          url: serverUrl,
          cleartext: false,
        },
      }
    : {}),
  android: {
    allowMixedContent: false,
  },
};

export default config;
