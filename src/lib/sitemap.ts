import { AGENT_PAGES } from "@/constants/agent-discovery";
import { isNoindexRoute } from "@/constants/noindex";
import { ROUTES } from "@/constants/routes";

const DATA_SOURCES: Partial<Record<string, string[]>> = {
  [ROUTES.ABOUT]: ["src/constants/team.ts"],
  [ROUTES.DOCS]: ["src/constants/projects.ts"],
  [ROUTES.FONT]: ["src/data/goeist-font.ts", "src/data/goeist-social.ts"],
  [ROUTES.HOME]: ["src/constants/projects.ts"],
  [ROUTES.PRESS]: ["src/constants/press.ts"],
  [ROUTES.SPONSORS]: ["src/constants/sponsors.ts"],
};

const pageUrl = (path: string, origin: URL) =>
  new URL(path.endsWith("/") ? path : `${path}/`, origin).href;

export const buildSitemapXml = (
  origin: URL,
  lastModified: (files: string[]) => string | undefined,
  extraPaths: string[] = []
) => {
  const known = new Set(AGENT_PAGES.map((page) => page.path));
  const entries = [
    ...AGENT_PAGES.map((page) => {
      const loc = pageUrl(page.path, origin);
      // Pages built from live or remote data have no reliable modification date.
      const lastmod =
        page.twin === "live" || page.path === ROUTES.SKILLS
          ? undefined
          : lastModified([
              `src/pages${page.path === "/" ? "/index" : page.path}.astro`,
              ...(DATA_SOURCES[page.path] ?? []),
            ]);
      return `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
    }),
    ...extraPaths
      .filter((path) => !(known.has(path) || isNoindexRoute(path)))
      .map((path) => `  <url><loc>${pageUrl(path, origin)}</loc></url>`),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;
};
