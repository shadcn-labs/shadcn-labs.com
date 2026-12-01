import type { APIContext } from "astro";
import { describe, expect, it } from "vitest";

import { GET } from "@/pages/sitemap.xml";

describe("sitemap.xml", () => {
  it("gives every URL a W3C datetime lastmod", async () => {
    const response = await GET({
      site: new URL("https://www.shadcn-labs.com"),
    } as APIContext);
    const xml = await response.text();
    const urls = xml.match(/<url>.*?<\/url>/gu) ?? [];

    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url).toMatch(
        /<lastmod>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z<\/lastmod>/u
      );
    }
    expect(xml).not.toContain("/sponsors/welcome");
  });
});
