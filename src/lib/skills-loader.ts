import type { Loader } from "astro/loaders";
import { z } from "astro/zod";

import { SKILL_SOURCES } from "@/constants/skills";
import { skillBlobBase, skillRawBase } from "@/lib/skills";

const FETCH_TIMEOUT_MS = 30_000;

/** `href`/`src` values that are neither absolute (`https:`, `mailto:`), rooted, nor fragments. */
const RELATIVE_URL =
  /\b(?<attribute>href|src)="(?![a-z][\d+.a-z-]*:|[#/])(?<path>[^"]+)"/giu;

/** GFM autolinks swallow a closing curly quote: `“… https://example.com/”`. */
const AUTOLINK_CLOSING_QUOTE =
  /(?<open><a href="https?:\/\/[^"]*?)(?:%E2%80%9D|%E2%80%99)+">(?<text>[^<]*?)(?<quote>[”’]+)<\/a>/giu;

/** Values the skills CLI accepts for `metadata.internal`. */
const INTERNAL_VALUES = new Set<unknown>([true, "true", "1"]);

export const skillSchema = z.object({
  compatibility: z.string().trim().optional(),
  description: z.string().trim().min(1),
  /** Directory under the repo's `skills/` folder. */
  dir: z.string(),
  name: z.string().trim().min(1),
  /** Position in SKILL_SOURCES, across all sources. */
  order: z.number(),
  project: z.string(),
  repo: z.string(),
});

const fetchSkillFile = async (repo: string, dir: string): Promise<string> => {
  const url = new URL("SKILL.md", skillRawBase({ dir, repo }));
  const response = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`[skills] ${url} responded ${response.status}`);
  }

  return response.text();
};

/** Relative links in a SKILL.md point at files beside it in the repo. */
const resolveRelativeUrls = (html: string, repo: string, dir: string) => {
  const blob = skillBlobBase({ dir, repo });
  const raw = skillRawBase({ dir, repo });

  return html.replaceAll(
    RELATIVE_URL,
    (_match, attribute: string, path: string) =>
      `${attribute}="${new URL(path, attribute === "src" ? raw : blob).href}"`
  );
};

const unlinkClosingQuotes = (html: string) =>
  html.replaceAll(AUTOLINK_CLOSING_QUOTE, '$<open>">$<text></a>$<quote>');

/**
 * Loads every skill listed in SKILL_SOURCES from GitHub at build time.
 * raw.githubusercontent.com is outside the REST API's anonymous rate limit,
 * so the build needs no token. A missing SKILL.md fails the build rather than
 * shipping a page without it.
 */
export const skillsLoader = (): Loader => ({
  load: async ({
    generateDigest,
    logger,
    parseData,
    renderMarkdown,
    store,
  }) => {
    const entries = SKILL_SOURCES.flatMap((source) =>
      source.skills.map((dir) => ({ ...source, dir }))
    );

    const loaded = await Promise.all(
      entries.map(async ({ dir, project, repo }, order) => {
        const id = `${project}/${dir}`;
        const body = await fetchSkillFile(repo, dir);
        const rendered = await renderMarkdown(body);
        const frontmatter = rendered.metadata?.frontmatter ?? {};

        if (INTERNAL_VALUES.has(frontmatter.metadata?.internal)) {
          throw new Error(
            `[skills] ${repo}/skills/${dir} is marked internal and must not be published; remove it from SKILL_SOURCES.`
          );
        }

        const data = await parseData({
          data: {
            compatibility: frontmatter.compatibility,
            description: frontmatter.description,
            dir,
            name: frontmatter.name ?? dir,
            order,
            project,
            repo,
          },
          id,
        });

        return {
          body,
          data,
          digest: generateDigest(body),
          id,
          rendered: {
            ...rendered,
            html: unlinkClosingQuotes(
              resolveRelativeUrls(rendered.html, repo, dir)
            ),
          },
        };
      })
    );

    store.clear();

    for (const entry of loaded) {
      store.set(entry);
    }

    logger.info(`Loaded ${entries.length} skills`);
  },
  name: "shadcn-labs-skills",
  schema: skillSchema,
});
