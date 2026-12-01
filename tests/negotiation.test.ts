import { readFile } from "node:fs/promises";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createAgentMiddleware,
  createNotFoundHandler,
  markdownTwinPath,
  negotiate,
} from "@/lib/aeo/negotiation";
import type { TwinManifest } from "@/lib/aeo/negotiation";

import { buildEdgeFunctionSource } from "../src/integrations/agent-discovery";

const BROWSER =
  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,*/*;q=0.8";
const GPTBOT =
  "Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)";

describe("negotiate", () => {
  it.each([
    [null, "html"],
    ["", "html"],
    [BROWSER, "html"],
    ["text/markdown", "markdown"],
    ["text/markdown, text/html;q=0.9", "markdown"],
    ["text/html, text/markdown;q=0.5", "html"],
    ["text/html;q=0.5, text/markdown;q=0.5", "html"],
    ["text/*;q=0.5, text/markdown;q=0", "html"],
    ["text/html;q=0, text/*;q=1", "markdown"],
    ["text/html;q=0.5, */*;q=1", "markdown"],
    ["*/*", "html"],
    ["image/png", null],
    ["text/markdown;q=0", null],
  ])("Accept %j -> %s", (accept, format) => {
    expect(negotiate(accept, "curl/8.0")).toBe(format);
  });

  it("serves Markdown to registered AI agents unless they name a type", () => {
    expect(negotiate("*/*", GPTBOT)).toBe("markdown");
    expect(negotiate(null, "Claude-User/1.0")).toBe("markdown");
    expect(negotiate("text/html", GPTBOT)).toBe("html");
  });

  it("does not serve agents Markdown that their Accept refuses", () => {
    expect(negotiate("*/*;q=0", GPTBOT)).toBeNull();
  });
});

describe("markdownTwinPath", () => {
  it.each([
    ["/", "/index.md"],
    ["/about", "/about.md"],
    ["/blog/hello/", "/blog/hello.md"],
  ])("%s -> %s", (path, twin) => {
    expect(markdownTwinPath(path)).toBe(twin);
  });
});

const manifest: TwinManifest = {
  "/": { path: "/index.md", tokens: 700 },
  "/about": { path: "/about.md", tokens: 500 },
  "/issues": { live: true, path: "/issues.md" },
};

const request = (path: string, headers: Record<string, string>) =>
  new Request(`https://www.shadcn-labs.com${path}`, { headers });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createAgentMiddleware", () => {
  const middleware = createAgentMiddleware(manifest);

  it("rewrites Markdown requests to the twin with AEO headers", async () => {
    const response = await middleware(
      request("/about/", { accept: "text/markdown" })
    );

    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://www.shadcn-labs.com/about.md"
    );
    expect(Object.fromEntries(response.headers)).toMatchObject({
      "content-type": "text/markdown; charset=utf-8",
      vary: "Accept, User-Agent",
      "x-aeo-version": "1.0",
      "x-content-type-options": "nosniff",
      "x-markdown-tokens": "500",
      "x-robots-tag": "noindex",
    });
  });

  it("serves the twin to registered AI agents", async () => {
    const response = await middleware(request("/", { "user-agent": GPTBOT }));

    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://www.shadcn-labs.com/index.md"
    );
  });

  it("fetches live twins, which a rewrite would render as the HTML path", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response("# Open issues\n", {
          headers: {
            "content-encoding": "br",
            "content-type": "text/markdown; charset=utf-8",
            "x-markdown-tokens": "4",
          },
        })
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await middleware(
      request("/issues", { accept: "text/markdown" })
    );

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://www.shadcn-labs.com/issues.md"),
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    expect(response.headers.has("x-middleware-rewrite")).toBe(false);
    expect(response.headers.has("content-encoding")).toBe(false);
    expect(response.headers.get("x-markdown-tokens")).toBe("4");
    expect(response.headers.get("vary")).toBe("Accept, User-Agent");
    expect(await response.text()).toBe("# Open issues\n");
  });

  it("answers 406 when neither representation is acceptable", async () => {
    const response = await middleware(
      request("/about", { accept: "image/png" })
    );

    expect(response.status).toBe(406);
    expect(response.headers.get("vary")).toBe("Accept, User-Agent");
    expect(await response.text()).toContain("text/html, text/markdown");
  });

  it("continues to HTML for HTML requests and pages without twins", async () => {
    for (const response of await Promise.all([
      middleware(request("/about", { accept: "text/html" })),
      middleware(request("/nope", { accept: "text/markdown" })),
    ])) {
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.has("x-middleware-rewrite")).toBe(false);
    }
  });
});

describe("createNotFoundHandler", () => {
  const handler = createNotFoundHandler({
    html: "<h1>Page not found</h1>",
    markdown: "# 404: Page not found\n",
  });

  it("returns the Markdown 404 with AEO headers when Markdown is preferred", async () => {
    const response = handler(request("/nope", { accept: "text/markdown" }));

    expect(response.status).toBe(404);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      "content-type": "text/markdown; charset=utf-8",
      vary: "Accept, User-Agent",
      "x-markdown-tokens": "6",
      "x-robots-tag": "noindex",
    });
    expect(await response.text()).toBe("# 404: Page not found\n");
  });

  it.each([
    "text/html, text/markdown;q=0",
    "text/html, text/markdown;q=0.5",
    // Neither acceptable: still the HTML 404, not a 406.
    "text/html;q=0, text/markdown;q=0",
  ])("keeps the HTML 404 for Accept %j", async (accept) => {
    const response = handler(request("/nope", { accept }));

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8"
    );
    expect(await response.text()).toBe("<h1>Page not found</h1>");
  });
});

describe("buildEdgeFunctionSource", () => {
  it("emits a self-contained edge module that negotiates", async () => {
    const source = buildEdgeFunctionSource(
      await readFile("src/lib/aeo/negotiation.ts", "utf-8"),
      `createAgentMiddleware(${JSON.stringify(manifest)})`
    );
    // The module is generated at runtime, so only a dynamic import can load it.
    const module = await import(
      `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
    );
    const response: Response = await module.default(
      request("/", { accept: "text/markdown" })
    );

    expect(source).not.toMatch(/^import /mu);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://www.shadcn-labs.com/index.md"
    );
  });
});
