import { estimateTokens } from "@usenotra/agentside";

export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";

export const markdownHeaders = (body: string): Record<string, string> => ({
  "Content-Type": MARKDOWN_CONTENT_TYPE,
  Vary: "Accept, User-Agent",
  "X-Content-Type-Options": "nosniff",
  "X-Markdown-Tokens": String(estimateTokens(body)),
  "X-Robots-Tag": "noindex",
});
