import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";

import { AGENT_PATHS } from "../constants/agent-discovery";

// Agent-facing HTTP behavior for the Vercel deployment.
//
// Every page is prerendered, so Vercel's filesystem phase serves `/` from
// `index.html` before `vercel.json` rewrites (or Astro middleware) could see
// the request. Content negotiation therefore has to live in the Build Output
// API routes ahead of `{ handle: "filesystem" }`, which this integration adds
// to the config the Vercel adapter writes.
// https://vercel.com/docs/build-output-api/configuration#routes

interface VercelRoute {
  continue?: boolean;
  dest?: string;
  handle?: string;
  has?: { key: string; type: "header"; value: string }[];
  headers?: Record<string, string>;
  src?: string;
  status?: number;
}

export interface VercelOutputConfig {
  [key: string]: unknown;
  overrides?: Record<string, { contentType?: string; path?: string }>;
  routes?: VercelRoute[];
}

const ACCEPTS_MARKDOWN: VercelRoute["has"] = [
  { key: "accept", type: "header", value: ".*text/markdown.*" },
];

// RFC 8288 Link header advertising the machine-readable resources.
export const HOMEPAGE_LINK_HEADER = [
  `<${AGENT_PATHS.HOME_MARKDOWN}>; rel="alternate"; type="text/markdown"`,
  `<${AGENT_PATHS.LLMS_TXT}>; rel="describedby"; type="text/plain"`,
  `<${AGENT_PATHS.AI_CATALOG}>; rel="ai-catalog"; type="application/json"`,
].join(", ");

const CONTENT_TYPES: [suffix: string, contentType: string][] = [
  [".md", "text/markdown; charset=utf-8"],
  [".tar.gz", "application/gzip"],
  [".txt", "text/plain; charset=utf-8"],
];

const escapeRegExp = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

const BEFORE_FILESYSTEM: VercelRoute[] = [
  {
    continue: true,
    headers: { Link: HOMEPAGE_LINK_HEADER, Vary: "Accept" },
    src: "^/$",
  },
  {
    continue: true,
    headers: { "Access-Control-Allow-Origin": "*" },
    src: `^(?:${escapeRegExp(AGENT_PATHS.AI_CATALOG)}|${escapeRegExp(AGENT_PATHS.AGENT_SKILLS)}/.*)$`,
  },
  { dest: AGENT_PATHS.HOME_MARKDOWN, has: ACCEPTS_MARKDOWN, src: "^/$" },
];

const NOT_FOUND_MARKDOWN: VercelRoute = {
  dest: AGENT_PATHS.NOT_FOUND_MARKDOWN,
  has: ACCEPTS_MARKDOWN,
  headers: { Vary: "Accept" },
  src: "^/.*$",
  status: 404,
};

/**
 * Adds Markdown negotiation, the Markdown 404, discovery headers, and exact
 * content types for agent files. `staticFiles` are paths relative to the
 * static output directory.
 */
export const addAgentRoutes = (
  config: VercelOutputConfig,
  staticFiles: string[]
): VercelOutputConfig => {
  const routes = [...(config.routes ?? [])];
  const filesystem = routes.findIndex((route) => route.handle === "filesystem");
  if (filesystem === -1) {
    throw new Error("Vercel output config has no filesystem handle.");
  }
  routes.splice(filesystem, 0, ...BEFORE_FILESYSTEM);

  // The adapter's last route sends unmatched paths to `/404.html`. Agents
  // asking for Markdown get the Markdown body with the same 404 status.
  const catchAll = routes.findLastIndex(
    (route) => route.src === "^/.*$" && route.status === 404
  );
  if (catchAll === -1) {
    routes.push(NOT_FOUND_MARKDOWN);
  } else {
    routes[catchAll] = {
      ...routes[catchAll],
      headers: { ...routes[catchAll].headers, Vary: "Accept" },
    };
    routes.splice(catchAll, 0, NOT_FOUND_MARKDOWN);
  }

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
  return {
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        if (!root) {
          return;
        }
        const configPath = new URL(".vercel/output/config.json", root);
        let config: VercelOutputConfig;
        try {
          config = JSON.parse(await readFile(configPath, "utf-8"));
        } catch {
          logger.warn("No Vercel output config found; skipping agent routes.");
          return;
        }
        const files = await readdir(fileURLToPath(dir), { recursive: true });
        const staticFiles = files.map((file) => file.replaceAll("\\", "/"));
        await writeFile(
          configPath,
          `${JSON.stringify(addAgentRoutes(config, staticFiles), null, 2)}\n`
        );
        logger.info("Added agent discovery routes to the Vercel output.");
      },
      "astro:config:done": ({ config }) => {
        ({ root } = config);
      },
    },
    name: "agent-discovery",
  };
};
