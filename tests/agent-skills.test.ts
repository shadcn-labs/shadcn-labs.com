import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

import { createTar, parseTarGzip } from "nanotar";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AGENT_SKILLS_SCHEMA,
  buildAgentSkillsIndex,
  parseSkillsTarball,
} from "@/lib/agent-skills";

const skillMd = (name: string, description = "Does a thing. Use when asked.") =>
  `---\nname: ${name}\ndescription: >-\n  ${description}\n---\n\n# ${name}\n`;

// Mirrors a GitHub codeload tarball: everything under `<repo>-<ref>/`.
const githubTarball = (files: Record<string, string>) =>
  new Uint8Array(
    gzipSync(
      createTar([
        { data: "# Skills", name: "skills-main/README.md" },
        ...Object.entries(files).map(([name, data]) => ({
          attrs: {
            mode: name.endsWith(".py") ? "755" : "644",
            mtime: 1_700_000_000_000,
          },
          data,
          name: `skills-main/skills/${name}`,
        })),
      ])
    )
  );

const sha256 = (data: Uint8Array) =>
  `sha256:${createHash("sha256").update(data).digest("hex")}`;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseSkillsTarball", () => {
  it("publishes SKILL.md-only skills as skill-md", async () => {
    const [skill] = await parseSkillsTarball(
      githubTarball({ "solo/SKILL.md": skillMd("solo") })
    );

    expect(skill).toMatchObject({
      description: "Does a thing. Use when asked.",
      name: "solo",
      type: "skill-md",
      url: "/.well-known/agent-skills/solo/SKILL.md",
    });
    expect(new TextDecoder().decode(skill.artifact)).toBe(skillMd("solo"));
    expect(skill.digest).toBe(sha256(skill.artifact));
  });

  it("archives skills with resources, rooted at the skill directory", async () => {
    const [skill] = await parseSkillsTarball(
      githubTarball({
        "bundle/SKILL.md": skillMd("bundle"),
        "bundle/references/guide.md": "# Guide",
        "bundle/scripts/run.py": "print(1)",
      })
    );

    expect(skill.type).toBe("archive");
    expect(skill.url).toBe("/.well-known/agent-skills/bundle.tar.gz");
    expect(skill.digest).toMatch(/^sha256:[0-9a-f]{64}$/u);
    expect(skill.digest).toBe(sha256(skill.artifact));

    const entries = await parseTarGzip(skill.artifact);
    expect(entries.map((entry) => entry.name)).toEqual([
      "references/guide.md",
      "scripts/run.py",
      "SKILL.md",
    ]);
    expect(entries.find((e) => e.name === "scripts/run.py")?.attrs?.mode).toBe(
      "0000755"
    );
  });

  it("produces identical archives for identical sources", async () => {
    const source = {
      "bundle/SKILL.md": skillMd("bundle"),
      "bundle/references/guide.md": "# Guide",
    };
    const [first] = await parseSkillsTarball(githubTarball(source));
    const [second] = await parseSkillsTarball(githubTarball(source));

    expect(second.digest).toBe(first.digest);
  });

  it("skips skills that break the Agent Skills naming rules", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const skills = await parseSkillsTarball(
      githubTarball({
        "Bad_Name/SKILL.md": skillMd("Bad_Name"),
        "good/SKILL.md": skillMd("good"),
        "mismatch/SKILL.md": skillMd("other"),
        "no-frontmatter/SKILL.md": "# Missing",
        "no-skill-md/README.md": "# Nope",
      })
    );

    expect(skills.map((skill) => skill.name)).toEqual(["good"]);
  });
});

describe("buildAgentSkillsIndex", () => {
  it("emits the v0.2.0 index fields without artifact bytes", async () => {
    const skills = await parseSkillsTarball(
      githubTarball({ "solo/SKILL.md": skillMd("solo") })
    );

    expect(buildAgentSkillsIndex(skills)).toEqual({
      $schema: AGENT_SKILLS_SCHEMA,
      skills: [
        {
          description: "Does a thing. Use when asked.",
          digest: skills[0].digest,
          name: "solo",
          type: "skill-md",
          url: "/.well-known/agent-skills/solo/SKILL.md",
        },
      ],
    });
  });
});
