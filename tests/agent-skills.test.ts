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

// A pax record is "<length> path=<value>\n", where <length> counts itself.
const paxRecord = (path: string) => {
  const body = ` path=${path}\n`;
  let length = Buffer.byteLength(body) + 1;
  while (String(length).length + Buffer.byteLength(body) !== length) {
    length = String(length).length + Buffer.byteLength(body);
  }
  return `${length}${body}`;
};

// nanotar only writes the 100-byte ustar name field, so mark a header as a
// pax extended header ("x") and recompute its checksum by hand.
const markPaxHeader = (tar: Uint8Array, offset: number) => {
  const header = tar.subarray(offset, offset + 512);
  header[156] = "x".codePointAt(0) ?? 0;
  header.fill(0x20, 148, 156);
  const checksum = header.reduce((sum, byte) => sum + byte, 0);
  header.set(
    new TextEncoder().encode(`${checksum.toString(8).padStart(6, "0")}\0 `),
    148
  );
};

// Mirrors a GitHub codeload tarball: everything under `<repo>-<ref>/`, with
// names over 100 bytes carried by a pax header, as `git archive` writes them.
const githubTarball = (files: Record<string, string>) => {
  const entries: {
    attrs?: { mode: string; mtime: number };
    data: string;
    name: string;
  }[] = [{ data: "# Skills", name: "skills-main/README.md" }];
  const paxIndexes: number[] = [];
  for (const [name, data] of Object.entries(files)) {
    const path = `skills-main/skills/${name}`;
    if (Buffer.byteLength(path) > 100) {
      paxIndexes.push(entries.length);
      entries.push({ data: paxRecord(path), name: "pax_header" });
    }
    entries.push({
      attrs: {
        mode: name.endsWith(".py") ? "755" : "644",
        mtime: 1_700_000_000_000,
      },
      data,
      name: Buffer.byteLength(path) > 100 ? "long_name" : path,
    });
  }
  const tar = createTar(entries);
  let offset = 0;
  for (const [index, entry] of entries.entries()) {
    if (paxIndexes.includes(index)) {
      markPaxHeader(tar, offset);
    }
    offset += 512 + Math.ceil(Buffer.byteLength(entry.data) / 512) * 512;
  }
  return new Uint8Array(gzipSync(tar));
};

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

  it("drops only the skill whose frontmatter is not valid YAML", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const skills = await parseSkillsTarball(
      githubTarball({
        "broken/SKILL.md": "---\nname: broken\ndescription: [unfinished\n---\n",
        "good/SKILL.md": skillMd("good"),
      })
    );

    expect(skills.map((skill) => skill.name)).toEqual(["good"]);
  });

  it("skips skills with paths over the 100-byte tar name limit", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    // 59 characters but 104 bytes in UTF-8.
    const longName = `references/${"é".repeat(45)}.md`;
    const skills = await parseSkillsTarball(
      githubTarball({
        "accented/SKILL.md": skillMd("accented"),
        [`accented/${longName}`]: "# Long",
        "good/SKILL.md": skillMd("good"),
      })
    );

    expect(longName.length).toBeLessThan(100);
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
