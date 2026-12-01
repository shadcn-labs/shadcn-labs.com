import type { APIRoute } from "astro";

import { estimateTokens, markdownHeaders } from "@/lib/aeo/negotiation";
import { buildIssuesMarkdown } from "@/lib/agent-markdown";
import {
  FAILURE_CACHE_TTL_SECONDS,
  ISSUES_CACHE_TTL_SECONDS,
  getIssuesByRepo,
} from "@/lib/github";

// Live like the page's issues island, with the same CDN caching.
export const prerender = false;

export const GET: APIRoute = async () => {
  const snapshot = await getIssuesByRepo();
  const body = buildIssuesMarkdown(snapshot);
  return new Response(body, {
    headers: {
      ...markdownHeaders(estimateTokens(body)),
      "CDN-Cache-Control":
        snapshot.groups === null
          ? `public, s-maxage=${FAILURE_CACHE_TTL_SECONDS}`
          : `public, s-maxage=${ISSUES_CACHE_TTL_SECONDS}, stale-while-revalidate=3600`,
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
};
