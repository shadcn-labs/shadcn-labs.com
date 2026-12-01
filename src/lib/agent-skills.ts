import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

import { createTar, parseTarGzip } from "nanotar";
import { parse as parseYaml } from "yaml";

import { AGENT_PATHS } from "@/constants/agent-discovery";

// Agent Skills Discovery RFC v0.2.0:
// https://github.com/cloudflare/agent-skills-discovery-rfc
export const AGENT_SKILLS_SCHEMA =
  "https://schemas.agentskills.io/discovery/0.2.0/schema.json";
export const SKILLS_REPO = "shadcn-labs/skills";

const SKILLS_TARBALL_URL = `https://codeload.github.com/${SKILLS_REPO}/tar.gz/refs/heads/main`;
// Agent Skills spec: 1-64 chars, lowercase alphanumerics and single hyphens.
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const MAX_SKILL_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 1024;
// ustar stores names in a 100-byte field; nanotar does not write prefixes.
const MAX_TAR_PATH_LENGTH = 100;
const FRONTMATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---(?:\r?\n|$)/u;
// `<repo>-<ref>/skills/<skill>/<path>` inside a GitHub tarball.
const SKILL_FILE = /^[^/]+\/skills\/(?<skill>[^/]+)\/(?<path>.+)$/u;

export type AgentSkillType = "archive" | "skill-md";

export interface AgentSkill {
  /** Raw bytes served at `url`; `digest` is computed from exactly these. */
  artifact: Uint8Array;
  description: string;
  digest: `sha256:${string}`;
  name: string;
  type: AgentSkillType;
  /** Path-absolute URL of the artifact on this site. */
  url: string;
}

interface SkillFile {
  data: Uint8Array;
  mode: string;
  /** Seconds since the UNIX epoch, as stored in the source tarball. */
  mtime: number;
  path: string;
}

const readFrontmatter = (markdown: string) => {
  const yaml = FRONTMATTER.exec(markdown)?.groups?.yaml;
  if (yaml === undefined) {
    return null;
  }
  let data: unknown;
  try {
    data = parseYaml(yaml);
  } catch {
    // Invalid YAML disqualifies only this skill, not the whole repository.
    return null;
  }
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const { description, name } = data as Record<string, unknown>;
  return typeof description === "string" && typeof name === "string"
    ? { description: description.trim(), name }
    : null;
};

// Archive contents are the skill directory itself (no wrapper directory),
// sorted and stamped with the source metadata so unchanged skills keep the
// same digest across builds.
const createSkillArchive = (files: SkillFile[]) =>
  new Uint8Array(
    gzipSync(
      createTar(
        files
          .toSorted((a, b) => a.path.localeCompare(b.path))
          .map((file) => ({
            attrs: {
              gid: 0,
              group: "",
              mode: file.mode,
              mtime: file.mtime * 1000,
              uid: 0,
              user: "",
            },
            data: file.data,
            name: file.path,
          }))
      )
    )
  );

const buildSkill = (name: string, files: SkillFile[]): AgentSkill | null => {
  if (name.length > MAX_SKILL_NAME_LENGTH || !SKILL_NAME.test(name)) {
    console.warn(`[agent-skills] Skipping "${name}": invalid skill name.`);
    return null;
  }
  const skillMd = files.find((file) => file.path === "SKILL.md");
  const frontmatter = skillMd
    ? readFrontmatter(new TextDecoder().decode(skillMd.data))
    : null;
  if (!(skillMd && frontmatter) || frontmatter.name !== name) {
    console.warn(
      `[agent-skills] Skipping "${name}": SKILL.md needs valid frontmatter whose name matches the directory.`
    );
    return null;
  }
  if (
    frontmatter.description.length === 0 ||
    frontmatter.description.length > MAX_DESCRIPTION_LENGTH
  ) {
    console.warn(
      `[agent-skills] Skipping "${name}": description must be 1-${MAX_DESCRIPTION_LENGTH} characters.`
    );
    return null;
  }
  // The ustar name field holds 100 bytes; multi-byte UTF-8 names fill it sooner.
  const longPath = files.find(
    (file) => Buffer.byteLength(file.path, "utf-8") > MAX_TAR_PATH_LENGTH
  );
  if (longPath) {
    console.warn(
      `[agent-skills] Skipping "${name}": "${longPath.path}" exceeds ${MAX_TAR_PATH_LENGTH} bytes.`
    );
    return null;
  }

  // Simple skills (SKILL.md only) SHOULD be distributed as `skill-md`.
  const type: AgentSkillType = files.length === 1 ? "skill-md" : "archive";
  const artifact =
    type === "skill-md" ? skillMd.data : createSkillArchive(files);
  return {
    artifact,
    description: frontmatter.description,
    digest: `sha256:${createHash("sha256").update(artifact).digest("hex")}`,
    name,
    type,
    url:
      type === "skill-md"
        ? `${AGENT_PATHS.AGENT_SKILLS}/${name}/SKILL.md`
        : `${AGENT_PATHS.AGENT_SKILLS}/${name}.tar.gz`,
  };
};

/** Builds discovery artifacts from a GitHub tarball of the skills repository. */
export const parseSkillsTarball = async (
  tarball: Uint8Array
): Promise<AgentSkill[]> => {
  const entries = await parseTarGzip(tarball, {
    filter: (entry) => entry.type === "file",
  });
  const filesBySkill = new Map<string, SkillFile[]>();
  for (const entry of entries) {
    const match = SKILL_FILE.exec(entry.name)?.groups;
    if (!(match?.skill && match.path)) {
      continue;
    }
    const files = filesBySkill.get(match.skill) ?? [];
    files.push({
      data: entry.data ?? new Uint8Array(),
      mode: entry.attrs?.mode ?? "644",
      mtime: entry.attrs?.mtime ?? 0,
      path: match.path,
    });
    filesBySkill.set(match.skill, files);
  }

  return [...filesBySkill]
    .map(([name, files]) => buildSkill(name, files))
    .filter((skill): skill is AgentSkill => skill !== null)
    .toSorted((a, b) => a.name.localeCompare(b.name));
};

let skillsPromise: Promise<AgentSkill[]> | undefined;

/**
 * Fetches the published skills once per build. A failed fetch yields an empty
 * list so a GitHub outage cannot block a deploy; the warning names the cause.
 */
export const getAgentSkills = (): Promise<AgentSkill[]> => {
  skillsPromise ??= (async () => {
    try {
      const response = await fetch(SKILLS_TARBALL_URL);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await parseSkillsTarball(
        new Uint8Array(await response.arrayBuffer())
      );
    } catch (error) {
      console.warn(
        `[agent-skills] Could not load ${SKILLS_REPO}; publishing no skills.`,
        error
      );
      return [];
    }
  })();
  return skillsPromise;
};

export const buildAgentSkillsIndex = (skills: AgentSkill[]) => ({
  $schema: AGENT_SKILLS_SCHEMA,
  skills: skills.map(({ description, digest, name, type, url }) => ({
    description,
    digest,
    name,
    type,
    url,
  })),
});
