import { toMarkdownPath } from "@usenotra/agentside";

import { SITE } from "@/constants/site";

// https://ai-catalog.io/
const AI_CATALOG_SPEC_VERSION = "0.9";
const PUBLISHER_DOMAIN = "shadcn-labs.com";

export interface CatalogSkill {
  description: string;
  dir: string;
  name: string;
  path: string;
}

const REPRESENTATIVE_QUERIES: Record<string, string[]> = {
  "icon-set-audit": [
    "audit my SVG icon set for inconsistencies",
    "why do my icons look uneven",
    "find stroke and sizing problems across an icon library",
  ],
  "icon-set-extend": [
    "add new icons that match my existing icon set",
    "restyle selected icons to match the rest of the set",
    "extend a Lucide-style icon library",
  ],
  "icon-set-generator": [
    "generate a consistent SVG icon set",
    "design a custom icon library from a style preset",
    "create matching icons for my app",
  ],
  "launch-shadcn-registry": [
    "launch my shadcn/ui registry",
    "submit my registry to awesome-shadcn-ui and registry.directory",
    "write launch posts for a new shadcn registry",
  ],
  "mastra-file-agents": [
    "split Mastra agents into one directory per agent",
    "migrate a Mastra agents map to file-based agents",
    "organize agents under src/mastra/agents",
  ],
  "tailwind-to-stylex": [
    "migrate Tailwind classes to StyleX",
    "convert className utilities to stylex.create",
    "move a React codebase from Tailwind to StyleX",
  ],
};

export const buildAiCatalog = (origin: URL, skills: CatalogSkill[]) => ({
  entries: skills.map((skill) => ({
    description: skill.description,
    displayName: skill.name,
    identifier: `urn:air:${PUBLISHER_DOMAIN}:${skill.name}:skill`,
    ...(REPRESENTATIVE_QUERIES[skill.dir] && {
      representativeQueries: REPRESENTATIVE_QUERIES[skill.dir],
    }),
    tags: ["agent-skill", "shadcn-labs"],
    type: "application/agent-skills+md",
    url: new URL(toMarkdownPath(skill.path), origin).href,
  })),
  host: {
    displayName: SITE.NAME,
    documentationUrl: new URL("/llms.txt", origin).href,
    identifier: PUBLISHER_DOMAIN,
    logoUrl: new URL("/favicon.svg", origin).href,
  },
  specVersion: AI_CATALOG_SPEC_VERSION,
});
