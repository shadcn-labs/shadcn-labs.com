import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { ROUTES } from "@/constants/routes";
import { gitLastModified } from "@/lib/last-modified";
import { buildSitemapXml } from "@/lib/sitemap";

const origin = new URL("https://www.shadcn-labs.com");
const entry = (xml: string, pagePath: string) =>
  xml.match(
    new RegExp(
      `<url><loc>${origin.href.slice(0, -1)}${pagePath}</loc>.*?</url>`,
      "u"
    )
  )?.[0];

describe("buildSitemapXml", () => {
  it("dates each page by its own source and data files", () => {
    const lastModified = vi.fn((files: string[]) =>
      files.includes("src/constants/projects.ts")
        ? "2026-11-20T00:00:00.000Z"
        : "2026-10-01T00:00:00.000Z"
    );
    const xml = buildSitemapXml(origin, lastModified);

    expect(lastModified).toHaveBeenCalledWith([
      "src/pages/index.astro",
      "src/constants/projects.ts",
    ]);
    expect(lastModified).toHaveBeenCalledWith(["src/pages/terms.astro"]);
    expect(entry(xml, "/")).toContain(
      "<lastmod>2026-11-20T00:00:00.000Z</lastmod>"
    );
    expect(entry(xml, "/terms/")).toContain(
      "<lastmod>2026-10-01T00:00:00.000Z</lastmod>"
    );
  });

  it("omits lastmod for live pages and when the date is unknown", () => {
    const xml = buildSitemapXml(origin, (files) =>
      files.includes("src/pages/about.astro")
        ? undefined
        : "2026-10-01T00:00:00.000Z"
    );

    for (const pagePath of ["/issues/", "/contributors/", "/about/"]) {
      expect(entry(xml, pagePath)).toBeDefined();
      expect(entry(xml, pagePath)).not.toContain("<lastmod>");
    }
    expect(xml).not.toContain("/sponsors/welcome");
  });

  it("adds generated paths once, without dates, and skips noindex ones", () => {
    const xml = buildSitemapXml(origin, () => "2026-10-01T00:00:00.000Z", [
      ROUTES.SKILLS,
      "/skills/termcn",
      ROUTES.SPONSORS_WELCOME,
    ]);

    expect(xml.match(/\/skills\/<\/loc>/gu)).toHaveLength(1);
    expect(entry(xml, "/skills/termcn/")).toBeDefined();
    expect(entry(xml, "/skills/termcn/")).not.toContain("<lastmod>");
    expect(xml).not.toContain("/sponsors/welcome");
  });
});

// Runs git in a fixture repository with fixed author and committer dates.
const fixtureGit = (cwd: string, args: string[], date?: string) =>
  execFileSync("git", args, {
    cwd,
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
    stdio: "ignore",
  });

describe("gitLastModified", () => {
  let root = "";
  let repo = "";
  let shallow = "";

  // Three commits with fixed dates, plus a depth-2 clone whose boundary is
  // the second commit, so results never depend on this checkout's history.
  beforeAll(() => {
    root = mkdtempSync(path.join(tmpdir(), "last-modified-"));
    repo = path.join(root, "repo");
    shallow = path.join(root, "shallow");
    mkdirSync(repo);
    fixtureGit(repo, ["init", "-q"]);
    for (const [file, date] of [
      ["a.txt", "2026-01-01T00:00:00Z"],
      ["b.txt", "2026-02-01T00:00:00Z"],
      ["c.txt", "2026-03-01T00:00:00Z"],
    ] as const) {
      writeFileSync(path.join(repo, file), file);
      fixtureGit(repo, ["add", file]);
      fixtureGit(
        repo,
        ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", file],
        date
      );
    }
    fixtureGit(root, [
      "clone",
      "-q",
      "--depth",
      "2",
      `file://${repo}`,
      shallow,
    ]);
  });

  afterAll(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it("returns the latest commit date across the given files", () => {
    expect(gitLastModified(["a.txt"], repo)).toBe("2026-01-01T00:00:00.000Z");
    expect(gitLastModified(["a.txt", "b.txt"], repo)).toBe(
      "2026-02-01T00:00:00.000Z"
    );
  });

  it("returns nothing for unknown files and outside a repository", () => {
    expect(gitLastModified(["missing.txt"], repo)).toBeUndefined();
    expect(gitLastModified(["a.txt"], root)).toBeUndefined();
  });

  it("refuses dates a shallow clone cannot know", () => {
    expect(gitLastModified(["c.txt"], shallow)).toBe(
      "2026-03-01T00:00:00.000Z"
    );
    // a.txt changed before the cut-off; the boundary commit stands in for it.
    expect(gitLastModified(["a.txt"], shallow)).toBeUndefined();
  });
});
