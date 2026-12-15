import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";

import { MARKDOWN_CONTENT_TYPE } from "@/lib/markdown-response";

export const prerender = true;

export const getStaticPaths = (async () => {
  const skills = await getCollection("skills");
  return skills.map((skill) => ({
    params: { slug: skill.id },
    props: { body: skill.body ?? "" },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(props.body, {
    headers: { "content-type": MARKDOWN_CONTENT_TYPE },
  });
