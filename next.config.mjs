/**
 * Built as a static site.
 *
 * The Android app has no Next.js server behind it: the WebView loads these
 * files straight off the device and talks to Supabase over HTTPS. That
 * rules out server components, server actions, route handlers and
 * middleware — everything here runs in the browser, and row-level security
 * in the database is what keeps one account's data away from another's,
 * exactly as it did for the web build.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  output: "export",
  // No image optimiser without a server, and the only images the app shows
  // are Supabase signed URLs rendered with plain <img> anyway.
  images: { unoptimized: true },
  // Every route becomes a folder with an index.html, which is what a
  // file-loading WebView needs — /jobs/ resolves, /jobs does not.
  trailingSlash: true,
};

export default nextConfig;
