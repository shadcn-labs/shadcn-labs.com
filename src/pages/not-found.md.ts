import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildNotFoundMarkdown } from "@/lib/agent-markdown";

export const prerender = true;

// Served with status 404 for `Accept: text/markdown` on unknown paths.
export const GET: APIRoute = ({ site }) =>
  new Response(buildNotFoundMarkdown(site ?? new URL(FALLBACK_SITE_ORIGIN)), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
