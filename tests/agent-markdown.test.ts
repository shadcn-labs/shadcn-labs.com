import { describe, expect, it } from "vitest";

import { PROJECTS } from "@/constants/projects";
import {
  buildHomeMarkdown,
  buildLlmsTxt,
  buildNotFoundMarkdown,
} from "@/lib/agent-markdown";

const origin = new URL("https://www.shadcn-labs.com");

describe("buildHomeMarkdown", () => {
  it("lists every project shown on the homepage", () => {
    const markdown = buildHomeMarkdown(origin);

    expect(markdown.startsWith("# Shadcn Labs\n")).toBe(true);
    for (const project of PROJECTS) {
      expect(markdown).toContain(
        `- [${project.name}](${project.url}): ${project.description}`
      );
    }
  });
});

describe("buildLlmsTxt", () => {
  const llms = buildLlmsTxt(origin);

  it("follows the llms.txt layout: H1, blockquote summary, then sections", () => {
    const lines = llms.split("\n");

    expect(lines[0]).toBe("# Shadcn Labs");
    expect(lines[2].startsWith("> ")).toBe(true);
    expect(llms).toMatch(/^## Optional$/mu);
  });

  it("tells agents when and how to use each project", () => {
    const whenToUse = llms
      .split("## When to use Shadcn Labs")[1]
      ?.split("\n## ")[0];

    expect(whenToUse).toBeDefined();
    for (const project of PROJECTS) {
      expect(whenToUse).toContain(`Use [${project.name}](${project.url})`);
    }
    expect(llms).toContain("## How to use Shadcn Labs");
    expect(llms).toContain("npx skills add shadcn-labs/skills");
  });
});

describe("buildNotFoundMarkdown", () => {
  it("explains the error and links to recovery resources", () => {
    const markdown = buildNotFoundMarkdown(origin);

    expect(markdown.length).toBeGreaterThanOrEqual(20);
    expect(markdown).toContain("https://www.shadcn-labs.com/llms.txt");
    expect(markdown).toContain("https://www.shadcn-labs.com/sitemap.xml");
  });
});
