import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  applyVercelBuildOutput,
  prerenderHtml,
} from "@usenotra/agentside/build";
import type { AstroIntegration } from "astro";

import { AGENT_PAGES, AGENT_PATHS } from "../constants/agent-discovery";

// Agent-facing HTTP behavior for the Vercel deployment, built on Agentside
// (https://useagentside.com/docs):
//
// - `prerenderHtml` turns every built page into a Markdown twin and writes it
//   next to the page, which also skips `404.html` and `noindex` pages
// - `applyVercelBuildOutput` adds the Build Output API routes ahead of the
//   filesystem phase: `Link`/`Vary` on pages, content types and `Vary` on
//   Markdown, `X-Robots-Tag` on direct `.md` requests, and the resource
//   rewrites for `Accept: text/markdown` and known AI agents
//
// Pages whose twin is written by an Astro endpoint or rendered live already
// have their `.md` file, so the HTML conversion skips them.
//
// https://vercel.com/docs/build-output-api/configuration#routes

/** Pages that keep a hand-written twin instead of a converted one. */
export const HAND_WRITTEN_TWINS = AGENT_PAGES.filter(
  (page) => page.twin !== "html"
).map((page) => page.path);

interface HeaderCondition {
  key: string;
  type: "header";
  value: string;
}

export interface VercelRoute {
  continue?: boolean;
  dest?: string;
  handle?: string;
  has?: HeaderCondition[];
  headers?: Record<string, string>;
  missing?: HeaderCondition[];
  middlewarePath?: string;
  src?: string;
  status?: number;
}

export interface VercelOutputConfig {
  [key: string]: unknown;
  overrides?: Record<string, { contentType?: string; path?: string }>;
  routes?: VercelRoute[];
}

const CONTENT_TYPES: [suffix: string, contentType: string][] = [
  [".md", "text/markdown; charset=utf-8"],
  [".tar.gz", "application/gzip"],
  [".txt", "text/plain; charset=utf-8"],
];

const escapeRegExp = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

/**
 * What Agentside leaves to the site: cross-origin reads of the discovery
 * documents, `noindex` on `llms.txt`, and exact content types for the files
 * the adapter would otherwise serve as `application/octet-stream`.
 */
export const addDiscoveryHeaders = (
  config: VercelOutputConfig,
  staticFiles: string[]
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
      src: `^(?:${escapeRegExp(AGENT_PATHS.AI_CATALOG)}|${escapeRegExp(AGENT_PATHS.AGENT_SKILLS)}/.*)$`,
    },
    {
      continue: true,
      headers: { "X-Robots-Tag": "noindex" },
      src: `^${escapeRegExp(AGENT_PATHS.LLMS_TXT)}$`,
    }
  );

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
          // The page title lives in the header (`<h1>` logo) rather than in
          // `<main>`, so converting the whole body keeps the title and avoids
          // Agentside falling back to the document `<h1>` for every page.
          selector: "body",
          siteUrl: site.href,
        });
        logger.info(`Wrote ${pages.length} Markdown twins.`);

        const outputDir = new URL(".vercel/output/", root);
        await applyVercelBuildOutput({
          llms: true,
          outputDir: fileURLToPath(outputDir),
          paths: [
            ...new Set([
              ...AGENT_PAGES.map((page) => page.path),
              ...pages.map((page) => page.path),
            ]),
          ],
          siteUrl: site.href,
        });

        const config = JSON.parse(
          await readFile(new URL("config.json", outputDir), "utf-8")
        ) as VercelOutputConfig;
        const files = await readdir(fileURLToPath(dir), { recursive: true });
        const staticFiles = files.map((file) => file.replaceAll("\\", "/"));
        await writeFile(
          new URL("config.json", outputDir),
          `${JSON.stringify(addDiscoveryHeaders(config, staticFiles), null, 2)}\n`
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
