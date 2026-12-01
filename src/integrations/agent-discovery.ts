import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";
import ts from "typescript";

import { AGENT_PAGES, AGENT_PATHS } from "../constants/agent-discovery";
import { htmlPageToMarkdown } from "../lib/aeo/html-to-markdown";
import {
  estimateTokens,
  markdownHeaders,
  markdownTwinPath,
  NEGOTIATED_VARY,
} from "../lib/aeo/negotiation";
import type { TwinManifest } from "../lib/aeo/negotiation";

// Agent-facing HTTP behavior for the Vercel deployment, following the AEO
// Spec v1.0 (https://dualmark.dev/docs/spec/overview) without its runtime:
//
// - every indexable page gets a Markdown twin at `<path>.md`
// - Markdown responses carry X-Markdown-Tokens, X-Robots-Tag: noindex,
//   Vary, nosniff, and X-AEO-Version
// - HTML pages advertise their twin with `Link: rel="alternate"`
// - `Accept` (RFC 9110 q-values, 406) and AI-agent User-Agents are negotiated
//   by an edge middleware generated from `src/lib/aeo/negotiation.ts`
//
// Pages are prerendered, so Vercel's filesystem phase would serve `index.html`
// before `vercel.json` rewrites or Astro middleware run. Everything here is
// therefore written into the Build Output API config the adapter produces.
// https://vercel.com/docs/build-output-api/configuration#routes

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
  middlewarePath?: string;
  missing?: HeaderCondition[];
  src?: string;
  status?: number;
}

export interface VercelOutputConfig {
  [key: string]: unknown;
  overrides?: Record<string, { contentType?: string; path?: string }>;
  routes?: VercelRoute[];
}

export const NEGOTIATION_FUNCTION = "_agent-negotiation";
export const NOT_FOUND_FUNCTION = "_agent-not-found";

const CONTENT_TYPES: [suffix: string, contentType: string][] = [
  [".md", "text/markdown; charset=utf-8"],
  [".tar.gz", "application/gzip"],
  [".txt", "text/plain; charset=utf-8"],
];

const escapeRegExp = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

const pagePattern = (path: string) =>
  path === "/" ? "^/$" : `^${escapeRegExp(path)}/?$`;

const twinLink = (path: string) =>
  `<${markdownTwinPath(path)}>; rel="alternate"; type="text/markdown"`;

// RFC 8288 Link header for the homepage: its twin plus site-wide resources.
export const HOMEPAGE_LINK_HEADER = [
  twinLink("/"),
  `<${AGENT_PATHS.LLMS_TXT}>; rel="describedby"; type="text/plain"`,
  `<${AGENT_PATHS.AI_CATALOG}>; rel="ai-catalog"; type="application/json"`,
].join(", ");

// Markdown headers except Content-Type, which `overrides` sets per file.
const markdownRouteHeaders = (tokens?: number) => {
  const { "Content-Type": _contentType, ...headers } = markdownHeaders(tokens);
  return headers;
};

// A request that names `text/html` without its own `q` parameter (so quality
// 1, the maximum) and never names `text/markdown` always negotiates to HTML:
// wildcards can only tie it, and ties prefer HTML. Browsers send exactly
// that, so they skip the edge functions; everything else is negotiated. The
// three conditions are disjoint, so no request runs a function twice.
const MARKDOWN: HeaderCondition = {
  key: "accept",
  type: "header",
  value: ".*text/markdown.*",
};
const NEGOTIABLE: Pick<VercelRoute, "has" | "missing">[] = [
  { has: [MARKDOWN] },
  {
    missing: [
      { key: "accept", type: "header", value: ".*text/(?:html|markdown).*" },
    ],
  },
  {
    // `text/html;q=…` (any parameter list before the next comma).
    has: [
      { key: "accept", type: "header", value: ".*text/html\\s*;[^,]*q=.*" },
    ],
    missing: [MARKDOWN],
  },
];

/**
 * Adds negotiation, twin discovery headers, Markdown response headers, the
 * negotiated 404, and exact content types. `markdownTokens` maps static `.md`
 * files (relative to the static output directory) to token estimates.
 */
export const addAgentRoutes = (
  config: VercelOutputConfig,
  staticFiles: string[],
  markdownTokens: Record<string, number>
): VercelOutputConfig => {
  const routes = [...(config.routes ?? [])];
  const filesystem = routes.findIndex((route) => route.handle === "filesystem");
  if (filesystem === -1) {
    throw new Error("Vercel output config has no filesystem handle.");
  }

  const pageNames = AGENT_PAGES.filter((page) => page.path !== "/").map(
    (page) => escapeRegExp(page.path.slice(1))
  );
  const allPages = `^/(?:(?:${pageNames.join("|")})/?)?$`;

  routes.splice(
    filesystem,
    0,
    ...AGENT_PAGES.map((page) => ({
      continue: true,
      headers: {
        Link: page.path === "/" ? HOMEPAGE_LINK_HEADER : twinLink(page.path),
        Vary: NEGOTIATED_VARY,
      },
      src: pagePattern(page.path),
    })),
    ...Object.entries(markdownTokens).map(([file, tokens]) => ({
      continue: true,
      headers: markdownRouteHeaders(tokens),
      src: `^/${escapeRegExp(file)}$`,
    })),
    {
      continue: true,
      headers: { "X-Robots-Tag": "noindex" },
      src: `^${escapeRegExp(AGENT_PATHS.LLMS_TXT)}$`,
    },
    {
      continue: true,
      headers: { "Access-Control-Allow-Origin": "*" },
      src: `^(?:${escapeRegExp(AGENT_PATHS.AI_CATALOG)}|${escapeRegExp(AGENT_PATHS.AGENT_SKILLS)}/.*)$`,
    },
    ...NEGOTIABLE.map((condition) => ({
      ...condition,
      continue: true,
      middlewarePath: NEGOTIATION_FUNCTION,
      src: allPages,
    }))
  );

  // The adapter's last route sends unmatched paths to `/404.html`. Requests
  // that may prefer Markdown get a 404 whose body is negotiated instead.
  const notFound = NEGOTIABLE.map((condition) => ({
    ...condition,
    dest: NOT_FOUND_FUNCTION,
    src: "^/.*$",
  }));
  const catchAll = routes.findLastIndex(
    (route) => route.src === "^/.*$" && route.status === 404
  );
  if (catchAll === -1) {
    routes.push(...notFound);
  } else {
    routes[catchAll] = {
      ...routes[catchAll],
      headers: { ...routes[catchAll].headers, Vary: NEGOTIATED_VARY },
    };
    routes.splice(catchAll, 0, ...notFound);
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

/** Which twin each page negotiates to, with token counts for static twins. */
export const buildTwinManifest = (
  markdownTokens: Record<string, number>
): TwinManifest =>
  Object.fromEntries(
    AGENT_PAGES.map((page) => {
      const path = markdownTwinPath(page.path);
      return [
        page.path,
        page.twin === "live"
          ? { live: true, path }
          : { path, tokens: markdownTokens[path.slice(1)] },
      ];
    })
  );

/**
 * Edge function source: the import-free negotiation module plus a default
 * export built from it, e.g. `createAgentMiddleware({...})`.
 */
export const buildEdgeFunctionSource = (
  negotiationSource: string,
  defaultExport: string
) =>
  `${
    ts.transpileModule(negotiationSource, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText
  }\nexport default ${defaultExport};\n`;

const writeEdgeFunction = async (
  outputDir: URL,
  name: string,
  source: string
) => {
  const functionDir = new URL(`functions/${name}.func/`, outputDir);
  await mkdir(functionDir, { recursive: true });
  await writeFile(new URL("index.mjs", functionDir), source);
  await writeFile(
    new URL(".vc-config.json", functionDir),
    `${JSON.stringify({ entrypoint: "index.mjs", runtime: "edge" })}\n`
  );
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

        await Promise.all(
          AGENT_PAGES.filter((page) => page.twin === "html").map(
            async (page) => {
              const htmlFile =
                page.path === "/"
                  ? "index.html"
                  : `${page.path.slice(1)}/index.html`;
              const html = await readFile(new URL(htmlFile, dir), "utf-8");
              await writeFile(
                new URL(markdownTwinPath(page.path).slice(1), dir),
                htmlPageToMarkdown(html, new URL(page.path, site))
              );
            }
          )
        );

        const files = await readdir(fileURLToPath(dir), { recursive: true });
        const staticFiles = files.map((file) => file.replaceAll("\\", "/"));
        const markdownFiles = staticFiles.filter((file) =>
          file.endsWith(".md")
        );
        const markdownTokens = Object.fromEntries(
          await Promise.all(
            markdownFiles.map(async (file) => [
              file,
              estimateTokens(await readFile(new URL(file, dir), "utf-8")),
            ])
          )
        ) as Record<string, number>;
        logger.info(
          `Wrote Markdown twins; ${Object.keys(markdownTokens).length} Markdown files.`
        );

        const outputDir = new URL(".vercel/output/", root);
        let config: VercelOutputConfig;
        try {
          config = JSON.parse(
            await readFile(new URL("config.json", outputDir), "utf-8")
          );
        } catch {
          logger.warn("No Vercel output config found; skipping agent routes.");
          return;
        }

        const negotiationSource = await readFile(
          new URL("src/lib/aeo/negotiation.ts", root),
          "utf-8"
        );
        const notFoundBodies = {
          html: await readFile(new URL("404.html", dir), "utf-8"),
          markdown: await readFile(
            new URL(AGENT_PATHS.NOT_FOUND_MARKDOWN.slice(1), dir),
            "utf-8"
          ),
        };
        await writeEdgeFunction(
          outputDir,
          NEGOTIATION_FUNCTION,
          buildEdgeFunctionSource(
            negotiationSource,
            `createAgentMiddleware(${JSON.stringify(buildTwinManifest(markdownTokens))})`
          )
        );
        await writeEdgeFunction(
          outputDir,
          NOT_FOUND_FUNCTION,
          buildEdgeFunctionSource(
            negotiationSource,
            `createNotFoundHandler(${JSON.stringify(notFoundBodies)})`
          )
        );
        await writeFile(
          new URL("config.json", outputDir),
          `${JSON.stringify(addAgentRoutes(config, staticFiles, markdownTokens), null, 2)}\n`
        );
        logger.info("Added agent negotiation functions and routes.");
      },
      "astro:config:done": ({ config }) => {
        ({ root } = config);
        site = config.site ? new URL(config.site) : undefined;
      },
    },
    name: "agent-discovery",
  };
};
