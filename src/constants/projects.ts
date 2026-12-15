import { ROUTES } from "./routes";

export type ProjectCategory =
  | "registries"
  | "templates"
  | "ports"
  | "skills"
  | "apps";

export const PROJECTS = [
  {
    category: "templates" as ProjectCategory,
    description:
      "shadcn/ui registry template with docs, landing page, and agent support",
    name: "startercn",
    url: "https://startercn.vercel.app",
  },
  {
    category: "skills" as ProjectCategory,
    description: "agent skills for shadcn registries & more",
    name: "skills",
    // Listed on /skills; `url` stays absolute for analytics host matching.
    route: ROUTES.SKILLS,
    url: "https://www.skills.sh/shadcn-labs/skills",
  },
  {
    category: "ports" as ProjectCategory,
    description: "CSS-in-JS port of shadcn/ui, built on StyleX",
    name: "shadcn-cssinjs",
    url: "https://shadcn-cssinjs.com",
  },
  {
    category: "apps" as ProjectCategory,
    description: "Visual form builder for shadcn/ui — drag, drop, ship",
    name: "shadcn-form",
    url: "https://www.shadcn-form.com/",
  },
  {
    category: "registries" as ProjectCategory,
    description: "terminal UI components for React, built on Ink and OpenTUI",
    name: "termcn",
    url: "https://termcn.dev",
  },
  {
    category: "registries" as ProjectCategory,
    description: "video components for React, built on Editframe",
    name: "framecn",
    url: "https://framecn.dev",
  },
  {
    category: "registries" as ProjectCategory,
    description: "open graph image components for React, built on Satori",
    name: "ogimagecn",
    url: "https://ogimagecn.com",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "customizable and production-ready AI agent recipes, built on Eve and Flue",
    name: "agentcn",
    url: "https://agentcn.run",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "ChatGPT/Claude/MCP app UI components for React, built on Base UI",
    name: "mcpcn",
    url: "https://mcpcn.dev",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "email components for React, built on React Email, MJML React and JSX Email",
    name: "emailcn",
    url: "https://emailcn.run",
  },
  {
    category: "registries" as ProjectCategory,
    description: "PDF components for React, built on Takumi and Forme",
    name: "pdfcn",
    url: "https://pdfcn.dev",
  },
  {
    category: "registries" as ProjectCategory,
    description: "rich text editor components for React, built on Tiptap",
    name: "editorcn",
    url: "https://editorcn.vercel.app",
  },
  {
    category: "registries" as ProjectCategory,
    description: "shader components for React, built on vgpu and TypeGPU",
    name: "shadercn",
    url: "https://shadercn.run",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "Chrome extension to inspect and extract shadcn-style theme tokens from any website",
    name: "inspectcn",
    url: "https://inspectcn.arhamkhnz.com/",
  },
  {
    category: "registries" as ProjectCategory,
    description: "ASCII-framed diagram components for MDX, built on Motion",
    name: "mdxcn",
    url: "https://www.mdxcn.dev",
  },
  {
    category: "registries" as ProjectCategory,
    description: "video components for React, built on Remotion",
    name: "snapcn",
    url: "https://snapcn.dev",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "sound-enabled components for React, built on the Web Audio API",
    name: "sensory-ui",
    url: "https://www.sensory-ui.com",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "animated React components rebuilt from Pinterest designs, built on Motion",
    name: "Pin UI",
    url: "https://www.pinui.xyz/",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "UI transition components for React, built on the View Transitions API",
    name: "transition-kit",
    url: "https://transition-kit.space/",
  },
  {
    category: "registries" as ProjectCategory,
    description:
      "animated button components for React, built on Motion, with an evil touch",
    name: "Evil Buttons",
    url: "https://www.evilbuttons.com/",
  },
  {
    category: "ports" as ProjectCategory,
    description: "shadcn/ui port for Remix 3",
    isNew: true,
    name: "shadcn-remix",
    url: "https://www.shadcn-remix.com/",
  },
];
