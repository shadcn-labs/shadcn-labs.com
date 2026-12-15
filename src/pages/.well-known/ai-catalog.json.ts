import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { buildAiCatalog } from "@/lib/ai-catalog";
import { skillHref } from "@/lib/skills";

export const prerender = true;

export const GET: APIRoute = async ({ site }) => {
  const skills = await getCollection("skills");

  return Response.json(
    buildAiCatalog(
      site ?? new URL(FALLBACK_SITE_ORIGIN),
      skills.map((skill) => ({
        description: skill.data.description,
        dir: skill.data.dir,
        name: skill.data.name,
        path: skillHref(skill.id),
      }))
    )
  );
};
