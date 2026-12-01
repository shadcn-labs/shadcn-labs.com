import type { APIRoute } from "astro";

import { estimateTokens, markdownHeaders } from "@/lib/aeo/negotiation";
import { buildContributorsMarkdown } from "@/lib/agent-markdown";
import {
  CONTRIBUTORS_CACHE_TTL_SECONDS,
  FAILURE_CACHE_TTL_SECONDS,
  getContributors,
} from "@/lib/github";

// Live like the page's contributors island, with the same CDN caching.
export const prerender = false;

export const GET: APIRoute = async () => {
  const contributors = await getContributors();
  const body = buildContributorsMarkdown(contributors);
  return new Response(body, {
    headers: {
      ...markdownHeaders(estimateTokens(body)),
      "CDN-Cache-Control":
        contributors === null
          ? `public, s-maxage=${FAILURE_CACHE_TTL_SECONDS}`
          : `public, s-maxage=${CONTRIBUTORS_CACHE_TTL_SECONDS}, stale-while-revalidate=${CONTRIBUTORS_CACHE_TTL_SECONDS}`,
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
};
