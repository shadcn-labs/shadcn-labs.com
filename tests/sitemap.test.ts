import { describe, expect, it, vi } from "vitest";

import { gitLastModified } from "@/lib/last-modified";
import { buildSitemapXml } from "@/lib/sitemap";

const origin = new URL("https://www.shadcn-labs.com");
const entry = (xml: string, path: string) =>
  xml.match(
    new RegExp(
      `<url><loc>${origin.href.slice(0, -1)}${path}</loc>.*?</url>`,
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

    for (const path of ["/issues/", "/contributors/", "/about/"]) {
      expect(entry(xml, path)).toBeDefined();
      expect(entry(xml, path)).not.toContain("<lastmod>");
    }
    expect(xml).not.toContain("/sponsors/welcome");
  });
});

describe("gitLastModified", () => {
  it("returns the commit date for tracked files and nothing for unknown ones", () => {
    expect(gitLastModified(["src/pages/about.astro"])).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u
    );
    expect(gitLastModified(["src/pages/does-not-exist.astro"])).toBeUndefined();
  });
});
