// Machine-readable endpoints for AI agents. Dependency-free so both the site
// and `astro.config.mjs` (which emits the Vercel routes) can import it.
export const AGENT_PATHS = {
  AGENT_SKILLS: "/.well-known/agent-skills",
  AGENT_SKILLS_INDEX: "/.well-known/agent-skills/index.json",
  AI_CATALOG: "/.well-known/ai-catalog.json",
  HOME_MARKDOWN: "/index.md",
  LLMS_TXT: "/llms.txt",
  NOT_FOUND_MARKDOWN: "/not-found.md",
  SITEMAP: "/sitemap.xml",
} as const;
