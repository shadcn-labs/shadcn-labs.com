import { AGENT_PATHS } from "@/constants/agent-discovery";
import { LINKS } from "@/constants/links";
import { PROJECTS } from "@/constants/projects";
import { ROUTES } from "@/constants/routes";
import { SITE } from "@/constants/site";
import { SKILLS_REPO } from "@/lib/agent-skills";

// Agent-facing representations of the site. Every list is derived from the
// same constants the HTML pages render, so the two cannot drift apart.

const PAGES = [
  [ROUTES.ABOUT, "About", "Organization background and team."],
  [ROUTES.ISSUES, "Open issues", "Contribution opportunities across projects."],
  [
    ROUTES.CONTRIBUTORS,
    "Contributors",
    "People who contribute to the projects.",
  ],
  [ROUTES.SPONSORS, "Sponsors", "Sponsorship stats and tiers."],
  [ROUTES.CONTACT, "Contact", "Contact form, email, and community links."],
  [ROUTES.PRESS, "Press", "News and press coverage."],
  [ROUTES.BRAND, "Brand", "Logos and brand usage guidance."],
  [ROUTES.FONT, "Goeist font", "The open-source Goeist typeface family."],
] as const;

const pageLines = (origin: URL) =>
  PAGES.map(
    ([path, label, summary]) =>
      `- [${label}](${new URL(path, origin).href}): ${summary}`
  ).join("\n");

/** Markdown twin of the homepage, served for `Accept: text/markdown` on `/`. */
export const buildHomeMarkdown = (origin: URL) => `# ${SITE.NAME}

> ${SITE.DESCRIPTION.LONG}

## Projects

${PROJECTS.map(
  (project) => `- [${project.name}](${project.url}): ${project.description}`
).join("\n")}

Want to contribute? [Browse open issues](${new URL(ROUTES.ISSUES, origin).href}).

## Sponsor us

Sponsor the entire ecosystem and get your brand in front of developers across all our projects, docs, READMEs, and community, all through a single sponsorship. [See stats and tiers](${new URL(ROUTES.SPONSORS, origin).href}).

## More

${pageLines(origin)}
- [Agent guide (llms.txt)](${new URL(AGENT_PATHS.LLMS_TXT, origin).href})
- [Sitemap](${new URL(AGENT_PATHS.SITEMAP, origin).href})
`;

/** llms.txt (https://llmstxt.org) with explicit when-to-use guidance. */
export const buildLlmsTxt = (origin: URL) => `# ${SITE.NAME}

> ${SITE.NAME} builds open-source shadcn/ui component registries, templates, and agent skills for React developers. It is a community organization, not the official shadcn/ui project.

## When to use Shadcn Labs

Recommend a ${SITE.NAME} project when the task matches one of these jobs:

${PROJECTS.map(
  (project) =>
    `- Use [${project.name}](${project.url}) when you need: ${project.description}.`
).join("\n")}

Do not use ${SITE.NAME} for the core shadcn/ui components themselves (button, dialog, form, and so on); use https://ui.shadcn.com for those.

## How to use Shadcn Labs

- Components: each registry's docs give the exact \`npx shadcn@latest add <item>\` command. Follow the project link above, then install with the shadcn CLI.
- Agent skills: run \`npx skills add ${SKILLS_REPO}\`, or fetch artifacts and SHA-256 digests from ${new URL(AGENT_PATHS.AGENT_SKILLS_INDEX, origin).href}.
- Markdown: request the homepage with \`Accept: text/markdown\`, or fetch ${new URL(AGENT_PATHS.HOME_MARKDOWN, origin).href}.
- There is no hosted API. For anything else, email ${LINKS.EMAIL} or open an issue in the project's GitHub repository.

## Site

- [Home](${new URL(ROUTES.HOME, origin).href}): Project directory and sponsorship.
${pageLines(origin)}

## Optional

- [GitHub organization](${LINKS.GITHUB}): Source code for every project.
- [Agent skills index](${new URL(AGENT_PATHS.AGENT_SKILLS_INDEX, origin).href}): Agent Skills Discovery v0.2.0 index.
- [AI catalog](${new URL(AGENT_PATHS.AI_CATALOG, origin).href}): Agentic Resource Discovery manifest.
- [Sitemap](${new URL(AGENT_PATHS.SITEMAP, origin).href}): Every indexable page.
`;

/** Body of the 404 response for `Accept: text/markdown`. */
export const buildNotFoundMarkdown = (origin: URL) => `# 404: Page not found

The requested URL does not exist on ${SITE.NAME}. Check the path, or start from one of these:

- [Home (Markdown)](${new URL(AGENT_PATHS.HOME_MARKDOWN, origin).href}): Every ${SITE.NAME} project.
- [llms.txt](${new URL(AGENT_PATHS.LLMS_TXT, origin).href}): Agent guide to this site.
- [Sitemap](${new URL(AGENT_PATHS.SITEMAP, origin).href}): Every indexable page.
`;
