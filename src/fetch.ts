import { toMarkdownPath } from "@usenotra/agentside";
import { astro, FetchState } from "astro/fetch";

import { AGENT_PAGES } from "@/constants/agent-discovery";

const LIVE_PATHS = new Set(
  AGENT_PAGES.filter((page) => page.twin === "live").map((page) => page.path)
);

export default {
  async fetch(request: Request) {
    const state = new FetchState(request);
    const path = state.pathname.replace(/\/$/u, "");
    // Vercel's Markdown rewrites keep the original URL when they reach the
    // function, where the prerendered page has no route.
    if (!state.routeData && LIVE_PATHS.has(path)) {
      const url = new URL(toMarkdownPath(path), request.url);
      const response = await astro(new FetchState(new Request(url, request)));
      // Only the `.md` twin is noindex; this response is for the canonical URL.
      response.headers.delete("X-Robots-Tag");
      return response;
    }
    return astro(state);
  },
};
