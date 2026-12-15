import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildContactMarkdown } from "@/lib/agent-markdown";
import { MARKDOWN_CONTENT_TYPE } from "@/lib/markdown-response";

// /contact renders on demand for its query string; its Markdown twin does not
// depend on the query, so it is prerendered.
export const prerender = true;

export const GET: APIRoute = ({ site }) =>
  new Response(buildContactMarkdown(site ?? new URL(FALLBACK_SITE_ORIGIN)), {
    headers: { "content-type": MARKDOWN_CONTENT_TYPE },
  });
