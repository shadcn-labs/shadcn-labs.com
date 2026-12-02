import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildHomeMarkdown } from "@/lib/agent-markdown";

export const prerender = true;

// Served for `Accept: text/markdown` on `/` by the agent-discovery routes.
export const GET: APIRoute = ({ site }) =>
  new Response(buildHomeMarkdown(site ?? new URL(FALLBACK_SITE_ORIGIN)), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
