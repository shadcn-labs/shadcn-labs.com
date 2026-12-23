import type { CollectionEntry } from "astro:content";

import { LINKS } from "@/constants/links";
import { ROUTES } from "@/constants/routes";

export type SkillEntry = CollectionEntry<"skills">;

export interface SkillGroup {
  project: string;
  repo: string;
  skills: SkillEntry[];
}

interface SkillLocation {
  dir: string;
  repo: string;
}

const ORG = "shadcn-labs";
const META_DESCRIPTION_LENGTH = 160;

/** Base URL that relative links inside a SKILL.md resolve against. */
export const skillBlobBase = ({ dir, repo }: SkillLocation): string =>
  `${LINKS.GITHUB}/${repo}/blob/HEAD/skills/${dir}/`;

/** Base URL that relative images inside a SKILL.md resolve against. */
export const skillRawBase = ({ dir, repo }: SkillLocation): string =>
  `https://raw.githubusercontent.com/${ORG}/${repo}/HEAD/skills/${dir}/`;

export const skillSourceUrl = ({ dir, repo }: SkillLocation): string =>
  `${LINKS.GITHUB}/${repo}/tree/HEAD/skills/${dir}`;

export const repoUrl = (repo: string): string => `${LINKS.GITHUB}/${repo}`;

export const repoLabel = (repo: string): string => `${ORG}/${repo}`;

/** `npx skills add` for one skill, or every skill in the repo without `name`. */
export const installCommand = (repo: string, name?: string): string =>
  `npx skills add ${ORG}/${repo}${name ? ` --skill ${name}` : ""}`;

export const skillHref = (id: string): string => `${ROUTES.SKILLS}/${id}`;

export const sortSkills = (skills: SkillEntry[]): SkillEntry[] =>
  skills.toSorted((a, b) => a.data.order - b.data.order);

/** Skills grouped by source repo, in SKILL_SOURCES order. */
export const groupSkills = (skills: SkillEntry[]): SkillGroup[] => {
  const groups = new Map<string, SkillGroup>();

  for (const skill of sortSkills(skills)) {
    const { project, repo } = skill.data;
    const group = groups.get(repo);

    if (group) {
      group.skills.push(skill);
      continue;
    }

    groups.set(repo, { project, repo, skills: [skill] });
  }

  return [...groups.values()];
};

export interface SkillPage {
  label: string;
  path: string;
  summary: string;
}

export const skillPages = (skills: SkillEntry[]): SkillPage[] => [
  ...groupSkills(skills).map((group) => ({
    label: `${group.project} skills`,
    path: skillHref(group.project),
    summary: group.skills.map((skill) => skill.data.name).join(", "),
  })),
  ...sortSkills(skills).map((skill) => ({
    label: skill.data.name,
    path: skillHref(skill.id),
    summary: skill.data.description,
  })),
];

/** Skill descriptions run long; meta descriptions are cut at a word. */
export const metaDescription = (text: string): string => {
  if (text.length <= META_DESCRIPTION_LENGTH) {
    return text;
  }

  const cut = text.slice(0, META_DESCRIPTION_LENGTH - 1);

  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};
