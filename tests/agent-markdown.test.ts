import { describe, expect, it } from "vitest";

import { AGENT_PAGES } from "@/constants/agent-discovery";
import { LINKS } from "@/constants/links";
import { PROJECTS } from "@/constants/projects";
import { markdownTwinPath } from "@/lib/aeo/negotiation";
import {
  buildContactMarkdown,
  buildContributorsMarkdown,
  buildHomeMarkdown,
  buildIssuesMarkdown,
  buildLlmsTxt,
  buildNotFoundMarkdown,
  buildSitemapMarkdown,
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
  const section = (title: string) =>
    llms.split(`## ${title}\n`)[1]?.split("\n## ")[0];

  it("follows the llms.txt layout: H1, blockquote summary, then sections", () => {
    const lines = llms.split("\n");

    expect(lines[0]).toBe("# Shadcn Labs");
    expect(lines[2].startsWith("> ")).toBe(true);
    expect(llms).toMatch(/^## Optional$/mu);
  });

  it("tells agents when and how to use each project", () => {
    for (const project of PROJECTS) {
      expect(section("When to use Shadcn Labs")).toContain(
        `Use [${project.name}](${project.url})`
      );
    }
    expect(section("How to use Shadcn Labs")).toContain(
      "npx skills add shadcn-labs/skills"
    );
  });

  it("links HTML pages and disambiguates the brand", () => {
    expect(section("Company")).toContain("https://www.shadcn-labs.com/about)");
    expect(section("Company")).not.toContain(".md)");
    expect(section("What We Do Not Do")).toContain(
      "not endorsed by or affiliated with shadcn"
    );
  });
});

describe("buildNotFoundMarkdown", () => {
  it("explains the error and links to recovery resources", () => {
    const markdown = buildNotFoundMarkdown(origin);

    expect(markdown.length).toBeGreaterThanOrEqual(20);
    expect(markdown).toContain("https://www.shadcn-labs.com/llms.txt");
    expect(markdown).toContain("https://www.shadcn-labs.com/sitemap.md");
  });
});

describe("buildSitemapMarkdown", () => {
  it("links every page's Markdown twin", () => {
    const markdown = buildSitemapMarkdown(origin);

    for (const page of AGENT_PAGES) {
      expect(markdown).toContain(
        `[${page.label}](https://www.shadcn-labs.com${markdownTwinPath(page.path)})`
      );
    }
  });
});

describe("buildContactMarkdown", () => {
  it("gives every contact channel", () => {
    const markdown = buildContactMarkdown(origin);

    expect(markdown).toContain(`mailto:${LINKS.EMAIL}`);
    expect(markdown).toContain(LINKS.DISCORD);
    expect(markdown).toContain("https://www.shadcn-labs.com/contact");
  });
});

describe("buildIssuesMarkdown", () => {
  it("lists open issues by repository", () => {
    const markdown = buildIssuesMarkdown({
      fetchedAt: "2026-12-01T00:00:00.000Z",
      groups: [
        {
          count: 1,
          issues: [
            {
              comments: 0,
              created_at: "2026-11-30T00:00:00Z",
              html_url: "https://github.com/shadcn-labs/termcn/issues/7",
              labels: [],
              number: 7,
              repository_url: "https://api.github.com/repos/shadcn-labs/termcn",
              title: "Add a spinner",
            },
          ],
          name: "termcn",
          url: "https://github.com/shadcn-labs/termcn",
        },
      ],
      stale: false,
    });

    expect(markdown).toContain(
      "## [termcn](https://github.com/shadcn-labs/termcn) (1 open)"
    );
    expect(markdown).toContain(
      "- [#7 Add a spinner](https://github.com/shadcn-labs/termcn/issues/7)"
    );
    expect(markdown).toContain("Last updated 2026-12-01T00:00:00.000Z.");
  });

  it("keeps issue links intact when titles contain brackets", () => {
    const markdown = buildIssuesMarkdown({
      fetchedAt: null,
      groups: [
        {
          count: 1,
          issues: [
            {
              comments: 0,
              created_at: "2026-11-30T00:00:00Z",
              html_url: "https://github.com/shadcn-labs/termcn/issues/8",
              labels: [],
              number: 8,
              repository_url: "https://api.github.com/repos/shadcn-labs/termcn",
              title: "Fix ] in [Spinner] \\ label",
            },
          ],
          name: "termcn",
          url: "https://github.com/shadcn-labs/termcn",
        },
      ],
      stale: false,
    });

    expect(markdown).toContain(
      String.raw`- [#8 Fix \] in \[Spinner\] \\ label](https://github.com/shadcn-labs/termcn/issues/8)`
    );
  });

  it("says when GitHub data is unavailable", () => {
    expect(
      buildIssuesMarkdown({ fetchedAt: null, groups: null, stale: false })
    ).toContain("Could not load issues right now.");
  });
});

describe("buildContributorsMarkdown", () => {
  it("lists contributors with their repositories", () => {
    expect(
      buildContributorsMarkdown([
        {
          avatarUrl: "",
          contributions: 3,
          htmlUrl: "https://github.com/octocat",
          login: "octocat",
          repos: ["termcn", "pdfcn"],
        },
      ])
    ).toContain(
      "- [octocat](https://github.com/octocat): 3 contributions to termcn, pdfcn"
    );
    expect(buildContributorsMarkdown(null)).toContain("Could not load");
  });
});
