import type { APIRoute } from "astro";

import { buildAgentSkillsIndex, getAgentSkills } from "@/lib/agent-skills";

export const prerender = true;

export const GET: APIRoute = async () =>
  Response.json(buildAgentSkillsIndex(await getAgentSkills()));
