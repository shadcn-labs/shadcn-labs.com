// @ts-check
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import { cacheVercel } from "@astrojs/vercel/cache";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import typegpu from "unplugin-typegpu/vite";

import { agentDiscovery } from "./src/integrations/agent-discovery.ts";

// https://astro.build/config
export default defineConfig({
  adapter: vercel({
    webAnalytics: {
      enabled: false,
    },
  }),
  // Query-aware contact shells are cached at the edge; deferred public data
  // components set their own CDN cache headers.
  cache: {
    provider: cacheVercel(),
  },
  image: {
    remotePatterns: [
      {
        hostname: "**.public.blob.vercel-storage.com",
        protocol: "https",
      },
      {
        hostname: "avatars.githubusercontent.com",
        protocol: "https",
      },
    ],
    service: {
      entrypoint: "astro/assets/services/sharp",
    },
  },
  // Runs after the Vercel adapter has written `.vercel/output/config.json`.
  integrations: [react(), agentDiscovery()],
  // Skill pages render remote SKILL.md files; code follows the site theme
  // through the --shiki-light/--shiki-dark variables (skill-detail.astro).
  markdown: {
    shikiConfig: {
      defaultColor: false,
      themes: { dark: "github-dark", light: "github-light" },
    },
  },
  output: "static",
  prefetch: {
    defaultStrategy: "hover",
    prefetchAll: true,
  },
  // Canonical production origin used to build absolute canonical + sitemap URLs.
  site: "https://www.shadcn-labs.com",
  vite: {
    // Compiles `'use gpu'` TypeScript functions to WGSL (contributor field).
    plugins: [tailwindcss(), typegpu()],
    resolve: {
      noExternal: ["react-tweet"],
    },
  },
});
