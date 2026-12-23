import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildSitemapMarkdown } from "@/lib/agent-markdown";
import { MARKDOWN_CONTENT_TYPE } from "@/lib/markdown-response";
import { skillPages } from "@/lib/skills";

export const prerender = true;

export const GET: APIRoute = async ({ site }) =>
  new Response(
    buildSitemapMarkdown(
      site ?? new URL(FALLBACK_SITE_ORIGIN),
      skillPages(await getCollection("skills"))
    ),
    { headers: { "content-type": MARKDOWN_CONTENT_TYPE } }
  );
