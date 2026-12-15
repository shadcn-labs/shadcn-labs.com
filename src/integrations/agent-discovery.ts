import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  applyVercelBuildOutput,
  prerenderHtml,
} from "@usenotra/agentside/build";
import type { AstroIntegration } from "astro";

import { AGENT_PAGES, AGENT_PATHS } from "../constants/agent-discovery";

const HAND_WRITTEN_TWINS = AGENT_PAGES.filter(
  (page) => page.twin !== "html"
).map((page) => page.path);

interface HeaderCondition {
  key: string;
  type: "header";
  value?: string;
}

interface VercelRoute {
  continue?: boolean;
  handle?: string;
  has?: HeaderCondition[];
  headers?: Record<string, string>;
  missing?: HeaderCondition[];
  src?: string;
  status?: number;
}

interface VercelOutputConfig {
  [key: string]: unknown;
  overrides?: Record<string, { contentType?: string; path?: string }>;
  routes?: VercelRoute[];
}

const CONTENT_TYPES: [suffix: string, contentType: string][] = [
  [".md", "text/markdown; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
];

const escapeRegExp = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

// Case-insensitive: each letter becomes `[xX]`.
const ACCEPTS_PAGE =
  String.raw`.*(text/(html|(x-)?markdown|\*)|\*/\*).*`.replaceAll(
    /[a-z]/gu,
    (c) => `[${c}${c.toUpperCase()}]`
  );

const addDiscoveryRoutes = (
  config: VercelOutputConfig,
  staticFiles: string[],
  pagePaths: string[]
): VercelOutputConfig => {
  const routes = [...(config.routes ?? [])];
  const filesystem = routes.findIndex((route) => route.handle === "filesystem");
  if (filesystem === -1) {
    throw new Error("Vercel output config has no filesystem handle.");
  }

  routes.splice(
    filesystem,
    0,
    {
      continue: true,
      headers: { "Access-Control-Allow-Origin": "*" },
      src: `^${escapeRegExp(AGENT_PATHS.AI_CATALOG)}$`,
    },
    {
      continue: true,
      headers: { "X-Robots-Tag": "noindex" },
      src: `^${escapeRegExp(AGENT_PATHS.LLMS_TXT)}$`,
    }
  );

  // Pages with an Accept header that rules out both HTML and Markdown get 406.
  routes.unshift({
    has: [{ key: "accept", type: "header" }],
    headers: { Vary: "Accept, User-Agent" },
    missing: [{ key: "accept", type: "header", value: ACCEPTS_PAGE }],
    src: `^(?:${pagePaths.map(escapeRegExp).join("|")})/?$`,
    status: 406,
  });

  const overrides = { ...config.overrides };
  for (const file of staticFiles) {
    const contentType = CONTENT_TYPES.find(([suffix]) =>
      file.endsWith(suffix)
    )?.[1];
    if (contentType) {
      overrides[file] = { ...overrides[file], contentType };
    }
  }

  return { ...config, overrides, routes };
};

export const agentDiscovery = (): AstroIntegration => {
  let root: URL | undefined;
  let site: URL | undefined;
  return {
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        if (!(root && site)) {
          throw new Error("agent-discovery needs `root` and `site` config.");
        }

        const pages = await prerenderHtml({
          dir: fileURLToPath(dir),
          exclude: HAND_WRITTEN_TWINS,
          // The page title is the header's <h1>, outside <main>.
          selector: "body",
          siteUrl: site.href,
        });
        logger.info(`Wrote ${pages.length} Markdown twins.`);

        const pagePaths = [
          ...new Set([
            ...AGENT_PAGES.map((page) => page.path),
            ...pages.map((page) => page.path),
          ]),
        ];
        const outputDir = new URL(".vercel/output/", root);
        await applyVercelBuildOutput({
          llms: true,
          outputDir: fileURLToPath(outputDir),
          paths: pagePaths,
          siteUrl: site.href,
        });

        const configUrl = new URL("config.json", outputDir);
        const config = JSON.parse(
          await readFile(configUrl, "utf-8")
        ) as VercelOutputConfig;
        const files = await readdir(fileURLToPath(dir), { recursive: true });
        const staticFiles = files.map((file) => file.replaceAll("\\", "/"));
        await writeFile(
          configUrl,
          `${JSON.stringify(addDiscoveryRoutes(config, staticFiles, pagePaths), null, 2)}\n`
        );
        logger.info("Added agent discovery and negotiation routes.");
      },
      "astro:config:done": ({ config }) => {
        ({ root } = config);
        site = config.site ? new URL(config.site) : undefined;
      },
    },
    name: "agent-discovery",
  };
};
