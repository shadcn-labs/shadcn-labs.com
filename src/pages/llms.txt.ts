import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildLlmsTxt } from "@/lib/agent-markdown";

export const prerender = true;

export const GET: APIRoute = ({ site }) =>
  new Response(buildLlmsTxt(site ?? new URL(FALLBACK_SITE_ORIGIN)), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
