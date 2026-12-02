import { defineConfig } from "oxlint";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core, astro],
  // Vendored EvilCharts registry code: kept as upstream ships it so
  // `shadcn add @evilcharts/...` can update it without a lint rewrite.
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    "src/components/evilcharts/**",
    "src/components/elastic-slider.tsx",
    "src/hooks/use-controllable-state.tsx",
  ],
  overrides: [
    {
      // The Agent Skills Discovery RFC fixes this URL as `<name>/SKILL.md`.
      files: ["src/pages/.well-known/agent-skills/*/SKILL.md.ts"],
      rules: { "unicorn/filename-case": "off" },
    },
  ],
});
