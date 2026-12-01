import { describe, expect, it } from "vitest";

import { AGENT_PAGES } from "@/constants/agent-discovery";
import { isNoindexRoute } from "@/constants/noindex";
import { ROUTES } from "@/constants/routes";
import { negotiate } from "@/lib/aeo/negotiation";

import {
  addAgentRoutes,
  buildTwinManifest,
  HOMEPAGE_LINK_HEADER,
  NEGOTIATION_FUNCTION,
  NOT_FOUND_FUNCTION,
} from "../src/integrations/agent-discovery";
import type {
  VercelOutputConfig,
  VercelRoute as Route,
} from "../src/integrations/agent-discovery";

// Shape written by @astrojs/vercel for this site.
const adapterConfig = (): VercelOutputConfig => ({
  routes: [
    {
      continue: true,
      headers: { "cache-control": "public, max-age=31536000, immutable" },
      src: "^/_astro(?:/(.*))$",
    },
    { handle: "filesystem" },
    { dest: "_render", src: "^/contact/?$" },
    { dest: "/404.html", src: "^/.*$", status: 404 },
  ],
  version: 3,
});

const tokens = { "about.md": 512, "index.md": 700, "not-found.md": 90 };
const build = () => addAgentRoutes(adapterConfig(), [], tokens).routes ?? [];

const filesystemIndex = (routes: Route[]) =>
  routes.findIndex((r) => r.handle === "filesystem");
// Whether Vercel's `has`/`missing` header conditions match this Accept value.
const matches = (route: Route, accept: string) =>
  (route.has ?? []).every((c) => new RegExp(c.value, "u").test(accept)) &&
  (route.missing ?? []).every((c) => !new RegExp(c.value, "u").test(accept));
const BROWSER =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
// Requests the routes may answer with HTML without negotiating.
const HTML_ONLY_ACCEPTS = [
  BROWSER,
  "text/html",
  "text/html, */*;q=0",
  "text/html,text/*;q=1",
  "application/json, text/html",
];
const NEGOTIABLE_ACCEPTS = [
  "text/markdown",
  "text/html, text/markdown;q=0",
  "*/*",
  "",
  "image/png",
  "text/html;q=0, text/*;q=1",
  "text/html;q=0.0, */*",
  "text/html;q=0.5, */*;q=1",
  "text/html;q=0.5",
];

describe("AGENT_PAGES", () => {
  it("covers every indexable route", () => {
    const indexable = Object.values(ROUTES).filter((p) => !isNoindexRoute(p));

    expect(AGENT_PAGES.map((page) => page.path).toSorted()).toEqual(
      indexable.toSorted()
    );
  });
});

describe("addAgentRoutes", () => {
  it("advertises each page's twin with Link and Vary before the filesystem", () => {
    const routes = build();
    const about = routes.findIndex((r) => r.src === "^/about/?$");

    expect(about).toBeLessThan(filesystemIndex(routes));
    expect(routes[about].headers).toEqual({
      Link: '</about.md>; rel="alternate"; type="text/markdown"',
      Vary: "Accept, User-Agent",
    });
    expect(routes.find((r) => r.src === "^/$")?.headers?.Link).toBe(
      HOMEPAGE_LINK_HEADER
    );
    expect(HOMEPAGE_LINK_HEADER).toContain(
      '</index.md>; rel="alternate"; type="text/markdown"'
    );
  });

  it("adds AEO headers and token counts to static Markdown files", () => {
    expect(build().find((r) => r.src === "^/about\\.md$")?.headers).toEqual({
      Vary: "Accept",
      "X-AEO-Version": "1.0",
      "X-Content-Type-Options": "nosniff",
      "X-Markdown-Tokens": "512",
      "X-Robots-Tag": "noindex",
    });
  });

  it("negotiates pages in middleware unless the request is certain to get HTML", () => {
    const routes = build();
    const negotiation = routes.filter(
      (r) => r.middlewarePath === NEGOTIATION_FUNCTION
    );
    const pages = new RegExp(negotiation[0].src ?? "$^", "u");

    expect(negotiation).toHaveLength(3);
    expect(routes.indexOf(negotiation[2])).toBeLessThan(
      filesystemIndex(routes)
    );
    for (const path of ["/", "/about", "/about/", "/sponsors", "/issues"]) {
      expect(pages.test(path)).toBe(true);
    }
    for (const path of [
      "/about.md",
      "/_astro/a.js",
      "/sponsors/welcome",
      "/x",
    ]) {
      expect(pages.test(path)).toBe(false);
    }
    for (const accept of HTML_ONLY_ACCEPTS) {
      expect(negotiation.filter((r) => matches(r, accept))).toHaveLength(0);
    }
    for (const accept of NEGOTIABLE_ACCEPTS) {
      expect(negotiation.filter((r) => matches(r, accept))).toHaveLength(1);
    }
  });

  it("only skips negotiation for requests that negotiate to HTML anyway", () => {
    const negotiation = build().filter(
      (r) => r.middlewarePath === NEGOTIATION_FUNCTION
    );
    for (const accept of [...HTML_ONLY_ACCEPTS, ...NEGOTIABLE_ACCEPTS]) {
      if (negotiation.every((r) => !matches(r, accept))) {
        for (const userAgent of ["Mozilla/5.0", "GPTBot/1.2"]) {
          expect(negotiate(accept, userAgent)).toBe("html");
        }
      }
    }
  });

  it("negotiates 404 bodies after real routes miss, under the same conditions", () => {
    const routes = build();
    const notFound = routes.filter((r) => r.dest === NOT_FOUND_FUNCTION);
    const html404 = routes.findIndex((r) => r.dest === "/404.html");

    expect(notFound).toHaveLength(3);
    expect(routes.indexOf(notFound[0])).toBeGreaterThan(
      routes.findIndex((r) => r.dest === "_render")
    );
    expect(routes.indexOf(notFound[2])).toBe(html404 - 1);
    for (const accept of NEGOTIABLE_ACCEPTS) {
      expect(notFound.filter((r) => matches(r, accept))).toHaveLength(1);
    }
    expect(notFound.filter((r) => matches(r, BROWSER))).toHaveLength(0);
    expect(routes[html404].headers).toEqual({ Vary: "Accept, User-Agent" });
  });

  it("allows cross-origin reads of the discovery documents", () => {
    const cors = build().find(
      (r) => r.headers?.["Access-Control-Allow-Origin"] === "*"
    );
    const pattern = new RegExp(cors?.src ?? "$^", "u");

    expect(pattern.test("/.well-known/ai-catalog.json")).toBe(true);
    expect(pattern.test("/.well-known/agent-skills/x.tar.gz")).toBe(true);
    expect(pattern.test("/about")).toBe(false);
  });

  it("sets exact content types for agent files", () => {
    const { overrides } = addAgentRoutes(
      adapterConfig(),
      [
        "about.md",
        "llms.txt",
        ".well-known/agent-skills/a.tar.gz",
        "index.html",
      ],
      {}
    );

    expect(overrides).toEqual({
      ".well-known/agent-skills/a.tar.gz": { contentType: "application/gzip" },
      "about.md": { contentType: "text/markdown; charset=utf-8" },
      "llms.txt": { contentType: "text/plain; charset=utf-8" },
    });
  });

  it("rejects configs without a filesystem phase", () => {
    expect(() => addAgentRoutes({ routes: [] }, [], {})).toThrow(/filesystem/u);
  });
});

describe("buildTwinManifest", () => {
  it("maps every page to its twin; static twins carry tokens, live ones are fetched", () => {
    const manifest = buildTwinManifest(tokens);

    expect(Object.keys(manifest)).toHaveLength(AGENT_PAGES.length);
    expect(manifest["/"]).toEqual({ path: "/index.md", tokens: 700 });
    expect(manifest["/issues"]).toEqual({ live: true, path: "/issues.md" });
  });
});
