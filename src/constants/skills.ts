export interface SkillSource {
  /** Route segment and label: skills live at /skills/<project>/<name>. */
  project: string;
  /** Repository under the shadcn-labs org. */
  repo: string;
  /** Directory names under the repo's `skills/` folder, in display order. */
  skills: readonly string[];
}

/**
 * Agent skills published by Shadcn Labs. The site fetches each SKILL.md at
 * build time; add a skill here when its repo ships a new `skills/<name>/`.
 * Skills marked `metadata.internal` stay private: listing one fails the build.
 */
export const SKILL_SOURCES: readonly SkillSource[] = [
  {
    project: "labs",
    repo: "skills",
    skills: [
      "launch-shadcn-registry",
      "component-wall",
      "logo-rush",
      "post-jump",
      "icon-set-generator",
      "icon-set-audit",
      "icon-set-extend",
      "tailwind-to-stylex",
      "mastra-file-agents",
    ],
  },
  {
    project: "snapcn",
    repo: "snapcn",
    skills: ["snapcn"],
  },
  {
    project: "mdxcn",
    repo: "mdxcn",
    skills: ["mdxcn"],
  },
];
