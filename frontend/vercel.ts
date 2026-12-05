import { routes, type VercelConfig } from "@vercel/config/v1";

// Set BACKEND_URL in the Vercel project settings, for example https://openpotholemap-api.koyeb.app.
const backend = process.env.BACKEND_URL?.replace(/\/+$/, "");
if (!backend || !backend.startsWith("https://")) {
  throw new Error("Set BACKEND_URL to the backend's https:// address before deploying.");
}

export const config: VercelConfig = {
  framework: "vite",
  buildCommand: "npm run build",
  outputDirectory: "dist",
  rewrites: [
    // Same-origin /api keeps the httpOnly sign-in cookie first-party, which browsers no longer send cross-site.
    routes.rewrite("/api/:path*", `${backend}/api/:path*`),
    routes.rewrite("/(.*)", "/index.html"),
  ],
  headers: [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    },
  ],
};
