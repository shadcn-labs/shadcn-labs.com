import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildNotFoundMarkdown } from "@/lib/agent-markdown";
import { MARKDOWN_CONTENT_TYPE } from "@/lib/markdown-response";

export const prerender = true;

export const GET: APIRoute = ({ site }) =>
  new Response(buildNotFoundMarkdown(site ?? new URL(FALLBACK_SITE_ORIGIN)), {
    headers: { "content-type": MARKDOWN_CONTENT_TYPE },
  });
