import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { gitLastModified } from "@/lib/last-modified";
import { buildSitemapXml } from "@/lib/sitemap";
import { groupSkills, skillHref } from "@/lib/skills";

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const skills = await getCollection("skills");
  const skillPaths = [
    ...groupSkills(skills).map(({ project }) => skillHref(project)),
    ...skills.map(({ id }) => skillHref(id)),
  ];

  return new Response(
    buildSitemapXml(
      site ?? new URL(FALLBACK_SITE_ORIGIN),
      gitLastModified,
      skillPaths
    ),
    { headers: { "content-type": "application/xml; charset=utf-8" } }
  );
};
