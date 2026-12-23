import { ROUTES } from "./routes";

export const AGENT_PATHS = {
  AI_CATALOG: "/.well-known/ai-catalog.json",
  HOME_MARKDOWN: "/index.md",
  LLMS_TXT: "/llms.txt",
  NOT_FOUND_MARKDOWN: "/404.md",
  SITEMAP: "/sitemap.xml",
  SITEMAP_MARKDOWN: "/sitemap.md",
} as const;

// html: converted at build time; endpoint: prerendered `.md.ts`; live: rendered on demand.
export interface AgentPage {
  label: string;
  path: string;
  summary: string;
  twin: "endpoint" | "html" | "live";
}

export const AGENT_PAGES: AgentPage[] = [
  {
    label: "Home",
    path: ROUTES.HOME,
    summary: "Project directory and sponsorship.",
    twin: "html",
  },
  {
    label: "API and CLI docs",
    path: ROUTES.DOCS,
    summary: "Registry JSON endpoints, install commands, and project docs.",
    twin: "html",
  },
  {
    label: "About",
    path: ROUTES.ABOUT,
    summary: "Organization background and team.",
    twin: "html",
  },
  {
    label: "Open issues",
    path: ROUTES.ISSUES,
    summary: "Live list of open issues across projects.",
    twin: "live",
  },
  {
    label: "Contributors",
    path: ROUTES.CONTRIBUTORS,
    summary: "Live list of people who contribute to the projects.",
    twin: "live",
  },
  {
    label: "Skills",
    path: ROUTES.SKILLS,
    summary: "Installable skills for AI coding agents.",
    twin: "html",
  },
  {
    label: "Sponsors",
    path: ROUTES.SPONSORS,
    summary: "Sponsorship stats and tiers.",
    twin: "html",
  },
  {
    label: "Contact",
    path: ROUTES.CONTACT,
    summary: "Email, Discord, and the contact form.",
    twin: "endpoint",
  },
  {
    label: "Press",
    path: ROUTES.PRESS,
    summary: "News and press coverage.",
    twin: "html",
  },
  {
    label: "Brand",
    path: ROUTES.BRAND,
    summary: "Logos and brand usage guidance.",
    twin: "html",
  },
  {
    label: "Goeist font",
    path: ROUTES.FONT,
    summary: "The open-source Goeist typeface family.",
    twin: "html",
  },
  {
    label: "Terms of service",
    path: ROUTES.TERMS,
    summary: "Terms for the site and sponsorships.",
    twin: "html",
  },
  {
    label: "Privacy policy",
    path: ROUTES.PRIVACY,
    summary: "What data the site collects and why.",
    twin: "html",
  },
  {
    label: "Refund policy",
    path: ROUTES.REFUNDS,
    summary: "Refunds for sponsorships.",
    twin: "html",
  },
];
