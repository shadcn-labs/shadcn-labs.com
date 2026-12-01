// HTML/Markdown content negotiation per the AEO Spec v1.0
// (https://dualmark.dev/docs/spec/overview), on top of RFC 9110 §12.5.1.
//
// This module MUST stay import-free: the build transpiles it on its own into
// the Vercel edge middleware that negotiates prerendered pages.

export const AEO_VERSION = "1.0";
export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";

// AI Agent Registry v1.0 (https://dualmark.dev/docs/spec/ai-bot-detection),
// matched as case-insensitive substrings of the User-Agent.
export const AI_AGENT_PATTERNS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Anthropic-ai",
  "Claude-Web",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "cohere-ai",
  "CCBot",
  "Bytespider",
  "DeepSeekBot",
  "Amazonbot",
  "YouBot",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "DuckAssistBot",
  "meta-externalagent",
  "meta-externalfetcher",
] as const;

export type Format = "html" | "markdown";

interface MediaRange {
  q: number;
  subtype: string;
  type: string;
}

const MEDIA_TYPES: Record<Format, [type: string, subtype: string]> = {
  html: ["text", "html"],
  markdown: ["text", "markdown"],
};

const parseAccept = (accept: string): MediaRange[] =>
  accept.split(",").flatMap((part) => {
    const [range = "", ...params] = part.split(";");
    const [type, subtype] = range.trim().toLowerCase().split("/");
    if (!(type && subtype)) {
      return [];
    }
    const qParam = params
      .map((param) => param.trim().toLowerCase())
      .find((param) => param.startsWith("q="));
    const q = qParam === undefined ? 1 : Number(qParam.slice(2));
    return Number.isFinite(q) && q >= 0 && q <= 1 ? [{ q, subtype, type }] : [];
  });

// The most specific matching range sets the quality (RFC 9110 §12.5.1);
// `undefined` means no range matches at all.
const qualityOf = (ranges: MediaRange[], format: Format) => {
  const [type, subtype] = MEDIA_TYPES[format];
  const exact = ranges.filter((r) => r.type === type && r.subtype === subtype);
  const partial = ranges.filter((r) => r.type === type && r.subtype === "*");
  const any = ranges.filter((r) => r.type === "*" && r.subtype === "*");
  const match = [exact, partial, any].find((group) => group.length > 0);
  return match ? Math.max(...match.map((r) => r.q)) : undefined;
};

export const isAiAgent = (userAgent: string | null) => {
  const ua = userAgent?.toLowerCase() ?? "";
  return AI_AGENT_PATTERNS.some((pattern) =>
    ua.includes(pattern.toLowerCase())
  );
};

export interface Negotiation {
  /** `null` means 406 Not Acceptable. */
  format: Format | null;
  /** True when the User-Agent, not the Accept header, picked Markdown. */
  byUserAgent: boolean;
}

/**
 * Picks HTML or Markdown. Absent Accept means HTML; equal quality prefers
 * HTML. Registered AI agents get Markdown unless they named a type
 * explicitly, so an explicit `Accept: text/html` always wins.
 */
export const negotiate = (
  accept: string | null,
  userAgent: string | null
): Negotiation => {
  const ranges = accept?.trim() ? parseAccept(accept) : [];
  const explicit = ranges.some(
    (r) =>
      r.type === "text" && (r.subtype === "html" || r.subtype === "markdown")
  );
  if (!explicit && isAiAgent(userAgent)) {
    return { byUserAgent: true, format: "markdown" };
  }
  if (ranges.length === 0) {
    return { byUserAgent: false, format: "html" };
  }
  const html = qualityOf(ranges, "html") ?? 0;
  const markdown = qualityOf(ranges, "markdown") ?? 0;
  if (html === 0 && markdown === 0) {
    return { byUserAgent: false, format: null };
  }
  return { byUserAgent: false, format: markdown > html ? "markdown" : "html" };
};

/** Token estimate for `X-Markdown-Tokens` (about four characters a token). */
export const estimateTokens = (text: string) =>
  Math.max(1, Math.ceil(text.length / 4));

/** `/` -> `/index.md`, `/blog/hello/` -> `/blog/hello.md`. */
export const markdownTwinPath = (pathname: string) => {
  const path = pathname.replace(/\/+$/u, "");
  return path === "" ? "/index.md" : `${path}.md`;
};

/** Headers every Markdown response carries (AEO Spec §4). */
export const markdownHeaders = (tokens?: number): Record<string, string> => ({
  "Content-Type": MARKDOWN_CONTENT_TYPE,
  Vary: "Accept",
  "X-AEO-Version": AEO_VERSION,
  "X-Content-Type-Options": "nosniff",
  ...(tokens !== undefined && { "X-Markdown-Tokens": String(tokens) }),
  "X-Robots-Tag": "noindex",
});

export type TwinManifest = Record<
  string,
  {
    /** Rendered on demand: fetched, since a rewrite would reach the
     * server function with the HTML page's path. */
    live?: boolean;
    path: string;
    tokens?: number;
  }
>;

/**
 * Vercel edge middleware (Build Output API protocol): serves the Markdown
 * twin (a rewrite for static twins, a fetch for live ones), answers 406, or
 * lets the request continue to HTML.
 */
export const createAgentMiddleware =
  (twins: TwinManifest) =>
  async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/(?<=.)\/+$/u, "");
    const twin = twins[pathname];
    if (!twin) {
      return new Response(null, { headers: { "x-middleware-next": "1" } });
    }

    const { byUserAgent, format } = negotiate(
      request.headers.get("accept"),
      request.headers.get("user-agent")
    );
    const vary = byUserAgent ? "Accept, User-Agent" : "Accept";
    if (format === null) {
      return new Response(
        "Not Acceptable\n\nSupported types: text/html, text/markdown\n",
        {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            Vary: vary,
          },
          status: 406,
        }
      );
    }
    if (format === "html") {
      return new Response(null, { headers: { "x-middleware-next": "1" } });
    }
    const target = new URL(twin.path, url);
    if (twin.live) {
      const upstream = await fetch(target, { headers: request.headers });
      const headers = new Headers(upstream.headers);
      // fetch() already decoded the body.
      headers.delete("content-encoding");
      headers.delete("content-length");
      headers.set("Vary", vary);
      return new Response(upstream.body, { headers, status: upstream.status });
    }
    return new Response(null, {
      headers: {
        ...markdownHeaders(twin.tokens),
        Vary: vary,
        "x-middleware-rewrite": target.href,
      },
    });
  };
