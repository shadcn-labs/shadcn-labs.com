import { describe, expect, it } from "vitest";

import { AGENT_PAGES, AGENT_PATHS } from "@/constants/agent-discovery";
import { isNoindexRoute } from "@/constants/noindex";
import { ROUTES } from "@/constants/routes";

import {
  addDiscoveryHeaders,
  HAND_WRITTEN_TWINS,
} from "../src/integrations/agent-discovery";
import type { VercelOutputConfig } from "../src/integrations/agent-discovery";

// Shape written by @astrojs/vercel for this site.
const adapterConfig = (): VercelOutputConfig => ({
  overrides: {},
  routes: [
    { handle: "filesystem" },
    { dest: "/404.html", src: "^/.*$", status: 404 },
  ],
});

const filesystemIndex = (config: VercelOutputConfig) =>
  config.routes?.findIndex((route) => route.handle === "filesystem") ?? -1;

describe("AGENT_PAGES", () => {
  it("covers every indexable route", () => {
    const indexable = Object.values(ROUTES).filter((p) => !isNoindexRoute(p));

    expect(AGENT_PAGES.map((page) => page.path).toSorted()).toEqual(
      indexable.toSorted()
    );
  });

  it("keeps hand-written twins for the pages that render their own", () => {
    expect(HAND_WRITTEN_TWINS.toSorted()).toEqual([
      ROUTES.CONTACT,
      ROUTES.CONTRIBUTORS,
      ROUTES.ISSUES,
    ]);
  });
});

describe("addDiscoveryHeaders", () => {
  it("allows cross-origin reads of the discovery documents before the filesystem", () => {
    const config = addDiscoveryHeaders(adapterConfig(), []);
    const routes = config.routes ?? [];
    const cors = routes.findIndex(
      (route) => route.headers?.["Access-Control-Allow-Origin"] === "*"
    );
    const pattern = new RegExp(routes[cors]?.src ?? "$^", "u");

    expect(cors).toBeGreaterThanOrEqual(0);
    expect(cors).toBeLessThan(filesystemIndex(config));
    expect(pattern.test(AGENT_PATHS.AI_CATALOG)).toBe(true);
    expect(pattern.test(`${AGENT_PATHS.AGENT_SKILLS}/x.tar.gz`)).toBe(true);
    expect(pattern.test("/about")).toBe(false);
  });

  it("keeps llms.txt out of search indexes", () => {
    const config = addDiscoveryHeaders(adapterConfig(), []);
    const noindex = config.routes?.find(
      (route) => route.headers?.["X-Robots-Tag"] === "noindex"
    );

    expect(
      new RegExp(noindex?.src ?? "$^", "u").test(AGENT_PATHS.LLMS_TXT)
    ).toBe(true);
  });

  it("sets exact content types for agent files", () => {
    const { overrides } = addDiscoveryHeaders(adapterConfig(), [
      "about.md",
      "llms.txt",
      ".well-known/agent-skills/a.tar.gz",
      "index.html",
    ]);

    expect(overrides).toEqual({
      ".well-known/agent-skills/a.tar.gz": { contentType: "application/gzip" },
      "about.md": { contentType: "text/markdown; charset=utf-8" },
      "llms.txt": { contentType: "text/plain; charset=utf-8" },
    });
  });

  it("rejects configs without a filesystem phase", () => {
    expect(() => addDiscoveryHeaders({ routes: [] }, [])).toThrow(
      /filesystem/u
    );
  });
});
