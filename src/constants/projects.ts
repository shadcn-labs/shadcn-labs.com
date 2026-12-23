import { ROUTES } from "./routes";

export type ProjectCategory =
  | "registries"
  | "templates"
  | "ports"
  | "skills"
  | "apps";

export interface Project {
  category: ProjectCategory;
  description: string;
  docs?: string;
  isNew?: boolean;
  name: string;
  /** shadcn registry index; items are served next to it as `<item>.json`. */
  registry?: string;
  route?: string;
  url: string;
}

export const PROJECTS: Project[] = [
  {
    category: "templates",
    description:
      "shadcn/ui registry template with docs, landing page, and agent support",
    docs: "https://startercn.vercel.app/docs",
    name: "startercn",
    registry: "https://startercn.vercel.app/r/registry.json",
    url: "https://startercn.vercel.app",
  },
  {
    category: "skills",
    description: "agent skills for shadcn registries & more",
    name: "skills",
    // Listed on /skills; `url` stays absolute for analytics host matching.
    route: ROUTES.SKILLS,
    url: "https://www.skills.sh/shadcn-labs/skills",
  },
  {
    category: "ports",
    description: "CSS-in-JS port of shadcn/ui, built on StyleX",
    docs: "https://shadcn-cssinjs.com/docs",
    name: "shadcn-cssinjs",
    registry: "https://shadcn-cssinjs.com/r/registry.json",
    url: "https://shadcn-cssinjs.com",
  },
  {
    category: "apps",
    description: "Visual form builder for shadcn/ui — drag, drop, ship",
    name: "shadcn-form",
    url: "https://www.shadcn-form.com/",
  },
  {
    category: "registries",
    description: "terminal UI components for React, built on Ink and OpenTUI",
    docs: "https://termcn.dev/docs",
    name: "termcn",
    registry: "https://termcn.dev/r/registry.json",
    url: "https://termcn.dev",
  },
  {
    category: "registries",
    description: "video components for React, built on Editframe",
    docs: "https://framecn.dev/docs",
    name: "framecn",
    registry: "https://framecn.dev/r/registry.json",
    url: "https://framecn.dev",
  },
  {
    category: "registries",
    description: "open graph image components for React, built on Satori",
    docs: "https://ogimagecn.com/docs",
    name: "ogimagecn",
    registry: "https://ogimagecn.com/r/registry.json",
    url: "https://ogimagecn.com",
  },
  {
    category: "registries",
    description:
      "customizable and production-ready AI agent recipes, built on Eve and Flue",
    docs: "https://agentcn.run/docs",
    name: "agentcn",
    registry: "https://agentcn.run/r/registry.json",
    url: "https://agentcn.run",
  },
  {
    category: "registries",
    description:
      "ChatGPT/Claude/MCP app UI components for React, built on Base UI",
    docs: "https://mcpcn.dev/docs",
    name: "mcpcn",
    registry: "https://mcpcn.dev/r/registry.json",
    url: "https://mcpcn.dev",
  },
  {
    category: "registries",
    description:
      "email components for React, built on React Email, MJML React and JSX Email",
    name: "emailcn",
    url: "https://emailcn.run",
  },
  {
    category: "registries",
    description: "PDF components for React, built on Takumi and Forme",
    docs: "https://pdfcn.dev/docs",
    name: "pdfcn",
    registry: "https://pdfcn.dev/r/registry.json",
    url: "https://pdfcn.dev",
  },
  {
    category: "registries",
    description: "rich text editor components for React, built on Tiptap",
    docs: "https://editorcn.vercel.app/docs",
    name: "editorcn",
    registry: "https://editorcn.vercel.app/r/registry.json",
    url: "https://editorcn.vercel.app",
  },
  {
    category: "registries",
    description: "shader components for React, built on vgpu and TypeGPU",
    docs: "https://shadercn.run/docs",
    name: "shadercn",
    registry: "https://shadercn.run/r/registry.json",
    url: "https://shadercn.run",
  },
  {
    category: "registries",
    description:
      "Chrome extension to inspect and extract shadcn-style theme tokens from any website",
    docs: "https://inspectcn.arhamkhnz.com/docs",
    name: "inspectcn",
    url: "https://inspectcn.arhamkhnz.com/",
  },
  {
    category: "registries",
    description: "ASCII-framed diagram components for MDX, built on Motion",
    docs: "https://www.mdxcn.dev/docs",
    name: "mdxcn",
    registry: "https://www.mdxcn.dev/r/registry.json",
    url: "https://www.mdxcn.dev",
  },
  {
    category: "registries",
    description: "video components for React, built on Remotion",
    docs: "https://snapcn.dev/docs",
    name: "snapcn",
    registry: "https://snapcn.dev/r/registry.json",
    url: "https://snapcn.dev",
  },
  {
    category: "registries",
    description:
      "sound-enabled components for React, built on the Web Audio API",
    docs: "https://www.sensory-ui.com/docs",
    name: "sensory-ui",
    url: "https://www.sensory-ui.com",
  },
  {
    category: "registries",
    description:
      "animated React components rebuilt from Pinterest designs, built on Motion",
    name: "Pin UI",
    registry: "https://www.pinui.xyz/r/registry.json",
    url: "https://www.pinui.xyz/",
  },
  {
    category: "registries",
    description:
      "UI transition components for React, built on the View Transitions API",
    docs: "https://transition-kit.space/docs",
    name: "transition-kit",
    registry: "https://transition-kit.space/r/registry.json",
    url: "https://transition-kit.space/",
  },
  {
    category: "ports",
    description: "shadcn/ui port for Remix 3",
    docs: "https://www.shadcn-remix.com/docs",
    name: "shadcn-remix",
    registry: "https://www.shadcn-remix.com/r/registry.json",
    url: "https://www.shadcn-remix.com/",
  },
  {
    category: "ports",
    description: "shadcn/ui port for Effect UI",
    isNew: true,
    name: "shadcn-effect",
    registry: "https://shadcn-effect.com/r/registry.json",
    url: "https://shadcn-effect.com",
  },
];
