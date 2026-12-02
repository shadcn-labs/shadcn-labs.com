import type { APIRoute, GetStaticPaths } from "astro";

import type { AgentSkill } from "@/lib/agent-skills";
import { getAgentSkills } from "@/lib/agent-skills";

export const prerender = true;

export const getStaticPaths = (async () => {
  const skills = await getAgentSkills();
  return skills
    .filter((skill) => skill.type === "skill-md")
    .map((skill) => ({
      params: { name: skill.name },
      props: { skill },
    }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ skill: AgentSkill }> = ({ props }) =>
  new Response(props.skill.artifact, {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
