import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Share previews need absolute image URLs. On Vercel the production host is provided at build time.
const site = process.env.APP_URL?.replace(/\/$/, "") || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
const absoluteOg = {
  name: "absolute-og-urls",
  transformIndexHtml: (html: string) =>
    site ? html.split('content="/og.png"').join(`content="${site}/og.png"`).replace("</head>", `  <meta property="og:url" content="${site}/" />\n  <link rel="canonical" href="${site}/" />\n</head>`) : html,
};

export default defineConfig({
  plugins: [react(), absoluteOg],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:4000" },
  },
});
