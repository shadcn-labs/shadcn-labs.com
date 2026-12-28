import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  applyVercelBuildOutput,
  prerenderHtml,
} from "@usenotra/agentside/build";
import type { AstroIntegration } from "astro";

import { AGENT_PAGES, AGENT_PATHS } from "../constants/agent-discovery";
import { MARKDOWN_CONTENT_TYPE } from "../lib/markdown-response";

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
  dest?: string;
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
  [".md", MARKDOWN_CONTENT_TYPE],
  [".txt", "text/plain; charset=utf-8"],
];

const escapeRegExp = (value: string) =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

const MAX_CONDITION_LENGTH = 4096;
const ALTERNATION_PREFIX = ".*(?:";
const ALTERNATION_SUFFIX = ").*";

const splitTopLevelAlternation = (source: string) => {
  const parts: string[] = [];
  let depth = 0;
  let inClass = false;
  let start = 0;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === "\\") {
      i += 1;
    } else if (inClass) {
      inClass = char !== "]";
    } else if (char === "[") {
      inClass = true;
    } else if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if (char === "|" && depth === 0) {
      parts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(source.slice(start));
  return parts;
};

// Vercel rejects header conditions over 4096 characters, and Agentside's
// user-agent pattern is longer, so its alternation is spread over several routes.
const splitLongConditions = (route: VercelRoute): VercelRoute[] => {
  const has = route.has ?? [];
  const index = has.findIndex(
    (condition) => (condition.value?.length ?? 0) > MAX_CONDITION_LENGTH
  );
  if (index === -1) {
    return [route];
  }
  const condition = has[index];
  const value = condition.value ?? "";
  if (
    !(
      value.startsWith(ALTERNATION_PREFIX) && value.endsWith(ALTERNATION_SUFFIX)
    )
  ) {
    throw new Error(`Cannot split long route condition on ${route.src}.`);
  }

  const budget =
    MAX_CONDITION_LENGTH -
    ALTERNATION_PREFIX.length -
    ALTERNATION_SUFFIX.length;
  const chunks: string[] = [];
  for (const part of splitTopLevelAlternation(
    value.slice(ALTERNATION_PREFIX.length, -ALTERNATION_SUFFIX.length)
  )) {
    const last = chunks.at(-1);
    if (last !== undefined && last.length + 1 + part.length <= budget) {
      chunks[chunks.length - 1] = `${last}|${part}`;
    } else {
      chunks.push(part);
    }
  }

  return chunks.map((chunk) => ({
    ...route,
    has: has.with(index, {
      ...condition,
      value: `${ALTERNATION_PREFIX}${chunk}${ALTERNATION_SUFFIX}`,
    }),
  }));
};

const HOME_SRC = "^/$";
const PAGE_MARKDOWN_DEST = "/$1.md";
const RENDER_FUNCTION = "_render";

// Vercel does not resolve a rewrite to a `.md` path that has no static file, so
// live pages go straight to the function, which picks the twin in src/fetch.ts.
const negotiateLivePages = (routes: VercelRoute[]): VercelRoute[] => {
  const first = routes.findIndex((route) => route.dest === PAGE_MARKDOWN_DEST);
  if (first === -1) {
    throw new Error("Vercel output config has no Markdown page routes.");
  }
  const paths = AGENT_PAGES.filter((page) => page.twin === "live").map((page) =>
    escapeRegExp(page.path.slice(1))
  );
  return routes.toSpliced(
    first,
    0,
    ...routes
      .filter((route) => route.dest === PAGE_MARKDOWN_DEST)
      .map((route) => ({
        ...route,
        dest: RENDER_FUNCTION,
        src: `^/(${paths.join("|")})/?$`,
      }))
  );
};

// Astro's catch-all serves 404.html to every client. Agents get 404.md under the
// same conditions that give them the homepage's Markdown.
const negotiateNotFound = (routes: VercelRoute[]): VercelRoute[] => {
  const conditions = routes.filter(
    (route) =>
      route.src === HOME_SRC && route.dest === AGENT_PATHS.HOME_MARKDOWN
  );
  const catchAll = routes.findIndex(
    (route) => route.status === 404 && route.dest === "/404.html"
  );
  if (conditions.length === 0 || catchAll === -1) {
    throw new Error("Vercel output config has no 404 or Markdown routes.");
  }
  const notFound = routes[catchAll];
  const headers = { ...notFound.headers, Vary: "Accept, User-Agent" };
  return routes.toSpliced(
    catchAll,
    1,
    ...conditions.map(({ has, missing }) => ({
      ...notFound,
      dest: AGENT_PATHS.NOT_FOUND_MARKDOWN,
      has,
      headers: { ...headers, "Content-Type": MARKDOWN_CONTENT_TYPE },
      ...(missing && { missing }),
    })),
    { ...notFound, headers }
  );
};

const addDiscoveryRoutes = (
  config: VercelOutputConfig,
  staticFiles: string[]
): VercelOutputConfig => {
  const routes = negotiateLivePages(
    negotiateNotFound((config.routes ?? []).flatMap(splitLongConditions))
  );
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
    },
    {
      continue: true,
      headers: { "X-Robots-Tag": "noindex" },
      src: `^${escapeRegExp(AGENT_PATHS.NOT_FOUND_MARKDOWN)}$`,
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
          // The header, outside <main>, supplies the page title.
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

        const configUrl = new URL("config.json", outputDir);
        const config = JSON.parse(
          await readFile(configUrl, "utf-8")
        ) as VercelOutputConfig;
        const files = await readdir(fileURLToPath(dir), { recursive: true });
        const staticFiles = files.map((file) => file.replaceAll("\\", "/"));
        await writeFile(
          configUrl,
          `${JSON.stringify(addDiscoveryRoutes(config, staticFiles), null, 2)}\n`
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
