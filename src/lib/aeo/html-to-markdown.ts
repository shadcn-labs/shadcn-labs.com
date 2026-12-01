import { NodeHtmlMarkdown } from "node-html-markdown";
import { parse } from "node-html-parser";
import type { HTMLElement } from "node-html-parser";

// Chrome and interactive widgets that carry no reading content.
const STRIPPED = [
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "canvas",
  "iframe",
  "button",
  "select",
  "input",
  "textarea",
  "[aria-hidden='true']",
  "[hidden]",
  "[role='status']",
].join(", ");

const SHOWN_AT_BREAKPOINT =
  /^(?:sm|md|lg|xl|2xl):(?:block|inline|inline-block|flex|inline-flex|grid|table|contents)$/u;
const BLOCK_DISPLAY = new Set(["block", "flex", "grid", "inline-block"]);
const HEADING = /^(?<hashes>#{1,6}) /u;

const converter = new NodeHtmlMarkdown({ bulletMarker: "-" });

const cleanHref = (href: string, base: URL) => {
  const url = new URL(href, base);
  url.search = new URLSearchParams(
    [...url.searchParams].filter(([key]) => !key.startsWith("utm_"))
  ).toString();
  return url.href;
};

// Drops headings left without content (for example sections filled in by
// client-side or deferred rendering), repeating until nested ones settle.
const dropEmptySections = (blocks: string[]): string[] => {
  const kept = blocks.filter((block, index) => {
    const level = HEADING.exec(block)?.groups?.hashes?.length;
    if (level === undefined) {
      return true;
    }
    const next = blocks[index + 1];
    if (next === undefined) {
      return false;
    }
    const nextLevel = HEADING.exec(next)?.groups?.hashes?.length;
    return nextLevel === undefined || nextLevel > level;
  });
  return kept.length === blocks.length ? kept : dropEmptySections(kept);
};

// Tailwind `hidden` without a breakpoint override is never shown (for example
// hover-only swaps); responsive content stays.
const removeNeverShown = (main: HTMLElement) => {
  for (const node of main.querySelectorAll(".hidden")) {
    if (!node.classList.value.some((name) => SHOWN_AT_BREAKPOINT.test(name))) {
      node.remove();
    }
  }
};

const cleanMedia = (main: HTMLElement, pageUrl: URL) => {
  for (const image of main.querySelectorAll("img")) {
    const src = image.getAttribute("src");
    if (image.getAttribute("alt")?.trim() && src) {
      image.setAttribute("src", new URL(src, pageUrl).href);
    } else {
      image.remove();
    }
  }
  for (const link of main.querySelectorAll("a")) {
    const href = link.getAttribute("href");
    if (!(link.text.trim() || link.querySelector("img"))) {
      link.remove();
    } else if (!href || href.startsWith("#")) {
      link.replaceWith(link.innerHTML);
    } else {
      link.setAttribute("href", cleanHref(href, pageUrl));
    }
  }
};

// Inline spans styled as blocks render on separate lines; keep their words
// apart once the styling is gone.
const separateBlockSpans = (main: HTMLElement) => {
  for (const span of main.querySelectorAll("span")) {
    if (
      span.previousSibling &&
      span.classList.value.some((name) => BLOCK_DISPLAY.has(name))
    ) {
      span.insertAdjacentHTML("beforebegin", " ");
    }
  }
};

/**
 * Converts a rendered page to its Markdown twin: an H1 from `<title>`, the
 * meta description as a summary, then the `<main>` content with page chrome,
 * widgets, in-page anchors, and tracking parameters removed.
 */
export const htmlPageToMarkdown = (html: string, pageUrl: URL): string => {
  const root = parse(html);
  const main = root.querySelector("main");
  if (!main) {
    throw new Error(`No <main> element in ${pageUrl.pathname}`);
  }
  // Page titles read "Page | Site"; the twin's H1 keeps only the page part.
  const title = (root.querySelector("title")?.text ?? "")
    .replace(/\s+\|[^|]*$/u, "")
    .trim();
  const description = root
    .querySelector("meta[name='description']")
    ?.getAttribute("content")
    ?.trim();

  for (const node of main.querySelectorAll(STRIPPED)) {
    node.remove();
  }
  removeNeverShown(main);
  cleanMedia(main, pageUrl);
  separateBlockSpans(main);

  const body = dropEmptySections(
    converter
      .translate(main.innerHTML)
      .trim()
      .split(/\n{2,}/u)
  ).join("\n\n");
  const summary = description ? `> ${description}\n\n` : "";
  return `# ${title}\n\n${summary}${body}\n`;
};
