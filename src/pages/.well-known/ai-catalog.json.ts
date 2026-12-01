import type { APIRoute } from "astro";

import { FALLBACK_SITE_ORIGIN } from "@/constants/site";
import { getAgentSkills } from "@/lib/agent-skills";
import { buildAiCatalog } from "@/lib/ai-catalog";

export const prerender = true;

export const GET: APIRoute = async ({ site }) =>
  Response.json(
    buildAiCatalog(
      site ?? new URL(FALLBACK_SITE_ORIGIN),
      await getAgentSkills()
    )
  );
