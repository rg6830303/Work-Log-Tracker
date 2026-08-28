import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native shell for the Android build.
 *
 * `webDir` is Next's static export. Everything in there is bundled into the
 * APK and served by the WebView from the device itself, so the app needs no
 * web host — only Supabase, which it talks to over HTTPS the same way the
 * browser build did.
 */
const config: CapacitorConfig = {
  appId: "app.worklogtracker",
  appName: "Work Log",
  webDir: "out",
  android: {
    // The log is money and hours; a screenshot of it in the task switcher
    // is not something to leave lying around.
    allowMixedContent: false,
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
