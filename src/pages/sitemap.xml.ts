import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { gitLastModified } from "@/lib/last-modified";
import { buildSitemapXml } from "@/lib/sitemap";
import { skillPages } from "@/lib/skills";

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const skills = skillPages(await getCollection("skills"));

  return new Response(
    buildSitemapXml(
      site ?? new URL(FALLBACK_SITE_ORIGIN),
      gitLastModified,
      skills.map((skill) => skill.path)
    ),
    { headers: { "content-type": "application/xml; charset=utf-8" } }
  );
};
