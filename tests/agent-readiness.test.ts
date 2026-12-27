import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";

// Runs against `pnpm build` output, replaying Vercel's routing table.
const OUTPUT = path.resolve(".vercel/output");
const STATIC = path.join(OUTPUT, "static");
const FUNCTION = path.join(OUTPUT, "functions/_render.func");
const ORIGIN = "https://www.shadcn-labs.com";

interface Condition {
  key: string;
  value?: string;
}

interface Route {
  continue?: boolean;
  dest?: string;
  handle?: string;
  has?: Condition[];
  headers?: Record<string, string>;
  missing?: Condition[];
  src?: string;
  status?: number;
}

const readJson = (file: string) => JSON.parse(readFileSync(file, "utf-8"));
const config: {
  overrides: Record<string, { contentType?: string }>;
  routes: Route[];
} = readJson(path.join(OUTPUT, "config.json"));
const { handler } = readJson(path.join(FUNCTION, ".vc-config.json"));
const { default: app } = await import(
  pathToFileURL(path.join(FUNCTION, handler)).href
);

const findStatic = (pathname: string) =>
  [pathname, path.posix.join(pathname, "index.html")]
    .map((file) => file.replace(/^\//u, ""))
    .find((file) => path.extname(file) && existsSync(path.join(STATIC, file)));

const matchesHeader =
  (request: Request) =>
  ({ key, value }: Condition) => {
    const header = request.headers.get(key);
    return (
      header !== null &&
      (value === undefined || new RegExp(`^(?:${value})$`, "u").test(header))
    );
  };

const matchRoute = (route: Route, pathname: string, request: Request) => {
  const match = route.src ? new RegExp(route.src, "u").exec(pathname) : null;
  const matches = matchesHeader(request);
  return (route.has ?? []).every(matches) &&
    !(route.missing ?? []).some(matches)
    ? match
    : null;
};

// The routing table's outcome: a static file, or undefined for the function.
const resolve = (pathname: string, request: Request) => {
  const headers = new Headers();
  let status = 200;
  let unresolved = false;
  for (const route of config.routes) {
    if (unresolved && route.status !== 404) {
      continue;
    }
    const existing =
      route.handle === "filesystem" ? findStatic(pathname) : undefined;
    if (existing) {
      return { file: existing, headers, status };
    }
    const match = matchRoute(route, pathname, request);
    if (match) {
      const expand = (value: string) => value.replaceAll("$1", match[1] ?? "");
      for (const [key, value] of Object.entries(route.headers ?? {})) {
        headers.set(key, expand(value));
      }
      status = route.status ?? status;
      if (route.dest === "_render") {
        return { headers, status };
      }
      if (route.dest) {
        const file = findStatic(expand(route.dest));
        if (file) {
          return { file, headers, status };
        }
        // Vercel answers a rewrite to a missing file with the 404 routes.
        unresolved = true;
        continue;
      }
      assert.ok(route.continue, `Unexpected final route ${route.src}`);
    }
  }
  throw new Error(`No route served ${pathname}.`);
};

const get = async (
  pathname: string,
  requestHeaders: Record<string, string> = {}
) => {
  const request = new Request(new URL(pathname, ORIGIN), {
    headers: requestHeaders,
  });
  const { file, headers, status } = resolve(pathname, request);
  if (!file) {
    const response: Response = await app.fetch(request);
    for (const [key, value] of response.headers) {
      headers.set(key, value);
    }
    return { body: await response.text(), headers, status: response.status };
  }
  if (!headers.has("content-type")) {
    headers.set(
      "content-type",
      config.overrides[file]?.contentType ??
        (file.endsWith(".html") ? "text/html; charset=utf-8" : "")
    );
  }
  return {
    body: readFileSync(path.join(STATIC, file), "utf-8"),
    headers,
    status,
  };
};

const MARKDOWN = { accept: "text/markdown" };
const BROWSER = {
  accept: "text/html,application/xhtml+xml,*/*;q=0.8",
  "user-agent": "Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36",
};
const MISSING = "/some-path-that-does-not-exist";

describe("404 pages", () => {
  for (const [name, headers] of Object.entries({
    "Accept: text/markdown": MARKDOWN,
    ClaudeBot: { "user-agent": "ClaudeBot/1.0" },
    GPTBot: { "user-agent": "GPTBot/1.0" },
  })) {
    test(`serve Markdown with status 404 for ${name}`, async () => {
      const response = await get(MISSING, headers);
      assert.equal(response.status, 404);
      assert.equal(
        response.headers.get("content-type"),
        "text/markdown; charset=utf-8"
      );
      assert.match(response.body, /^# Page not found\n/u);
      for (const file of ["/llms.txt", "/sitemap.md"]) {
        assert.ok(response.body.includes(`${ORIGIN}${file}`));
      }
    });
  }

  for (const [name, headers] of Object.entries({
    "Markdown with q=0": { accept: "text/markdown;q=0, text/html" },
    browsers: BROWSER,
  })) {
    test(`serve HTML with status 404 for ${name}`, async () => {
      const response = await get(MISSING, headers);
      assert.equal(response.status, 404);
      assert.match(response.headers.get("content-type") ?? "", /^text\/html/u);
      assert.equal(response.headers.get("vary"), "Accept, User-Agent");
    });
  }
});

describe("existing pages", () => {
  for (const pathname of ["/", "/about", "/issues", "/contributors"]) {
    test(`${pathname} negotiates HTML and Markdown`, async () => {
      const html = await get(pathname, BROWSER);
      assert.equal(html.status, 200);
      assert.match(html.headers.get("content-type") ?? "", /^text\/html/u);

      const markdown = await get(pathname, MARKDOWN);
      assert.equal(markdown.status, 200);
      assert.match(
        markdown.headers.get("content-type") ?? "",
        /^text\/markdown/u
      );
      assert.equal(markdown.headers.get("x-robots-tag"), null);
      assert.ok(
        markdown.headers
          .get("link")
          ?.includes(`<${ORIGIN}${pathname}>; rel="canonical"`)
      );
    });
  }
});

describe("organization schema", () => {
  test("includes contact details and an address", async () => {
    const { body } = await get("/", BROWSER);
    const organization = [
      ...body.matchAll(
        /<script[^>]*type="application\/ld\+json"[^>]*>(?<json>.*?)<\/script>/gsu
      ),
    ]
      .map((match) => JSON.parse(match.groups?.json ?? "null"))
      .find((schema) => schema?.["@type"] === "Organization");
    assert.ok(organization?.contactPoint.email);
    assert.deepEqual(organization.address, {
      "@type": "PostalAddress",
      addressCountry: "IN",
      addressLocality: "Mumbai",
    });
  });
});
