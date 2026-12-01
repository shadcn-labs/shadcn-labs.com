import { describe, expect, it } from "vitest";

import {
  addAgentRoutes,
  HOMEPAGE_LINK_HEADER,
} from "../src/integrations/agent-discovery";
import type { VercelOutputConfig } from "../src/integrations/agent-discovery";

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

const markdownRequest = {
  key: "accept",
  type: "header",
  value: ".*text/markdown.*",
};

describe("addAgentRoutes", () => {
  it("negotiates the homepage before the filesystem serves index.html", () => {
    const { routes = [] } = addAgentRoutes(adapterConfig(), []);
    const filesystem = routes.findIndex((r) => r.handle === "filesystem");
    const markdown = routes.findIndex(
      (r) => r.src === "^/$" && r.dest === "/index.md"
    );

    expect(markdown).toBeGreaterThan(-1);
    expect(markdown).toBeLessThan(filesystem);
    expect(routes[markdown].has).toEqual([markdownRequest]);
    expect(new RegExp(markdownRequest.value, "u").test("text/markdown")).toBe(
      true
    );
    expect(
      new RegExp(markdownRequest.value, "u").test(
        "text/html,application/xhtml+xml,*/*;q=0.8"
      )
    ).toBe(false);
  });

  it("sends Link and Vary headers on both homepage representations", () => {
    const { routes = [] } = addAgentRoutes(adapterConfig(), []);
    const headerRoute = routes.findIndex((r) => r.src === "^/$" && r.continue);
    const markdown = routes.findIndex((r) => r.dest === "/index.md");

    expect(headerRoute).toBeLessThan(markdown);
    expect(routes[headerRoute].headers).toEqual({
      Link: HOMEPAGE_LINK_HEADER,
      Vary: "Accept",
    });
    expect(HOMEPAGE_LINK_HEADER).toContain(
      '</llms.txt>; rel="describedby"; type="text/plain"'
    );
  });

  it("returns a Markdown 404 only after real routes and files miss", () => {
    const { routes = [] } = addAgentRoutes(adapterConfig(), []);
    const notFoundMarkdown = routes.findIndex(
      (r) => r.dest === "/not-found.md"
    );
    const htmlNotFound = routes.findIndex((r) => r.dest === "/404.html");

    expect(notFoundMarkdown).toBeGreaterThan(
      routes.findIndex((r) => r.dest === "_render")
    );
    expect(notFoundMarkdown).toBe(htmlNotFound - 1);
    expect(routes[notFoundMarkdown]).toMatchObject({
      has: [markdownRequest],
      src: "^/.*$",
      status: 404,
    });
    expect(routes[htmlNotFound]).toMatchObject({
      headers: { Vary: "Accept" },
      status: 404,
    });
  });

  it("allows cross-origin reads of the discovery documents", () => {
    const { routes = [] } = addAgentRoutes(adapterConfig(), []);
    const cors = routes.find(
      (r) => r.headers?.["Access-Control-Allow-Origin"] === "*"
    );
    const pattern = new RegExp(cors?.src ?? "$^", "u");

    expect(pattern.test("/.well-known/ai-catalog.json")).toBe(true);
    expect(pattern.test("/.well-known/agent-skills/index.json")).toBe(true);
    expect(pattern.test("/.well-known/agent-skills/x.tar.gz")).toBe(true);
    expect(pattern.test("/about")).toBe(false);
  });

  it("sets exact content types for agent files", () => {
    const { overrides } = addAgentRoutes(adapterConfig(), [
      "index.md",
      "not-found.md",
      "llms.txt",
      ".well-known/agent-skills/tailwind-to-stylex.tar.gz",
      "index.html",
    ]);

    expect(overrides).toEqual({
      ".well-known/agent-skills/tailwind-to-stylex.tar.gz": {
        contentType: "application/gzip",
      },
      "index.md": { contentType: "text/markdown; charset=utf-8" },
      "llms.txt": { contentType: "text/plain; charset=utf-8" },
      "not-found.md": { contentType: "text/markdown; charset=utf-8" },
    });
  });

  it("rejects configs without a filesystem phase", () => {
    expect(() => addAgentRoutes({ routes: [] }, [])).toThrow(/filesystem/u);
  });
});
