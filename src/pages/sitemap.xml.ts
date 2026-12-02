import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { gitLastModified } from "@/lib/last-modified";
import { buildSitemapXml } from "@/lib/sitemap";

export const prerender = true;

export const GET: APIRoute = ({ site }) =>
  new Response(
    buildSitemapXml(site ?? new URL(FALLBACK_SITE_ORIGIN), gitLastModified),
    { headers: { "content-type": "application/xml; charset=utf-8" } }
  );
