import { describe, expect, it } from "vitest";

import type { AgentSkill } from "@/lib/agent-skills";
import { buildAiCatalog } from "@/lib/ai-catalog";

const origin = new URL("https://www.shadcn-labs.com");

const skill = (name: string, type: AgentSkill["type"]): AgentSkill => ({
  artifact: new Uint8Array(),
  description: `${name} description`,
  digest: `sha256:${"0".repeat(64)}`,
  name,
  type,
  url:
    type === "archive"
      ? `/.well-known/agent-skills/${name}.tar.gz`
      : `/.well-known/agent-skills/${name}/SKILL.md`,
});

describe("buildAiCatalog", () => {
  const catalog = buildAiCatalog(origin, [
    skill("tailwind-to-stylex", "archive"),
    skill("new-skill", "skill-md"),
  ]);

  it("describes the host and spec version", () => {
    expect(catalog.specVersion).toBe("0.9");
    expect(catalog.host).toMatchObject({
      displayName: "Shadcn Labs",
      identifier: "shadcn-labs.com",
    });
  });

  it("gives every entry a urn:air id, a media type, and exactly one of url or data", () => {
    for (const entry of catalog.entries) {
      expect(entry.identifier).toMatch(
        /^urn:air:shadcn-labs\.com:[a-z0-9-]+:skill$/u
      );
      expect(entry.displayName).toBeTruthy();
      expect(entry.type).toMatch(/^application\/agent-skills\+(?:gzip|md)$/u);
      expect("url" in entry !== "data" in entry).toBe(true);
    }
  });

  it("links to the hosted artifact with its digest", () => {
    expect(catalog.entries[0]).toMatchObject({
      digest: `sha256:${"0".repeat(64)}`,
      type: "application/agent-skills+gzip",
      url: "https://www.shadcn-labs.com/.well-known/agent-skills/tailwind-to-stylex.tar.gz",
    });
    expect(catalog.entries[1].type).toBe("application/agent-skills+md");
  });

  it("adds 2-5 representative queries for known skills only", () => {
    const [known, unknown] = catalog.entries;

    expect(known.representativeQueries?.length).toBeGreaterThanOrEqual(2);
    expect(known.representativeQueries?.length).toBeLessThanOrEqual(5);
    expect(unknown).not.toHaveProperty("representativeQueries");
  });
});
