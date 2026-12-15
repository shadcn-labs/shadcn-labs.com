import { AGENT_PAGES } from "@/constants/agent-discovery";
import { isNoindexRoute } from "@/constants/noindex";
import { ROUTES } from "@/constants/routes";

// Data files whose edits change a page as much as edits to the page itself.
const DATA_SOURCES: Partial<Record<string, string[]>> = {
  [ROUTES.ABOUT]: ["src/constants/team.ts"],
  [ROUTES.FONT]: ["src/data/goeist-font.ts", "src/data/goeist-social.ts"],
  [ROUTES.HOME]: ["src/constants/projects.ts"],
  [ROUTES.PRESS]: ["src/constants/press.ts"],
  [ROUTES.SKILLS]: ["src/pages/skills/index.astro"],
  [ROUTES.SPONSORS]: ["src/constants/sponsors.ts"],
};

const pageUrl = (path: string, origin: URL) =>
  new URL(path.endsWith("/") ? path : `${path}/`, origin).href;

/**
 * sitemap.xml for every indexable page. `<lastmod>` is the last change to the
 * page's own source and data; it is omitted for pages listing live GitHub data
 * and wherever `lastModified` cannot tell, as the sitemap protocol allows.
 * `extraPaths` adds generated routes, such as one per skill, without a date.
 */
export const buildSitemapXml = (
  origin: URL,
  lastModified: (files: string[]) => string | undefined,
  extraPaths: string[] = []
) => {
  const known = new Set(AGENT_PAGES.map((page) => page.path));
  const entries = [
    ...AGENT_PAGES.map((page) => {
      const loc = pageUrl(page.path, origin);
      const lastmod =
        page.twin === "live"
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
