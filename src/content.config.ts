import { defineCollection } from "astro:content";

import { skillsLoader } from "@/lib/skills-loader";

const skills = defineCollection({ loader: skillsLoader() });

export const collections = { skills };
