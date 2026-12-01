import { describe, expect, it } from "vitest";

import { htmlPageToMarkdown } from "@/lib/aeo/html-to-markdown";

const page = `<!doctype html><html><head>
<title>About | Shadcn Labs</title>
<meta name="description" content="Who we are.">
</head><body>
<header><a href="/">Shadcn Labs</a></header>
<main>
  <div aria-hidden="true"><span>~ ~ ~</span></div>
  <section>
    <h2><a href="#about">About</a></h2>
    <p>Built in <a href="https://example.com/map?utm_source=www.shadcn-labs.com&q=1">Mumbai</a>.
    <a href="/issues">Contribute</a>.</p>
    <button>Copy</button><svg><path d="M0"/></svg>
    <img src="/icon.png" alt=""><img src="/team.png" alt="The team">
    <div role="status">Loading…</div>
  </section>
  <section><h2>Audience</h2><h3>Live</h3></section>
  <section>
    <h2>Press</h2>
    <a href="https://news.test/1"><img src="/f.png" alt=""><span class="block">Weekly</span><span class="block">Issue 1</span></a>
    <a href="#tier"><span class="group-hover:hidden">Your logo here</span><span class="hidden group-hover:inline">Take this spot</span></a>
    <span class="hidden md:inline">Wide screens</span>
    <a href="https://x.test/post"><img src="/avatar.png" alt=""></a>
  </section>
</main>
<footer>© Shadcn Labs</footer>
</body></html>`;

describe("htmlPageToMarkdown", () => {
  const markdown = htmlPageToMarkdown(
    page,
    new URL("https://www.shadcn-labs.com/about")
  );

  it("titles the twin and keeps the main content", () => {
    expect(markdown.startsWith("# About\n\n> Who we are.\n\n## About\n")).toBe(
      true
    );
    expect(markdown).toContain(
      "![The team](https://www.shadcn-labs.com/team.png)"
    );
  });

  it("drops chrome, widgets, decorative markup, and loading states", () => {
    for (const text of [
      "~ ~ ~",
      "Copy",
      "© Shadcn Labs",
      "Loading",
      "icon.png",
      "#about",
    ]) {
      expect(markdown).not.toContain(text);
    }
  });

  it("makes links absolute and strips tracking parameters", () => {
    expect(markdown).toContain("[Mumbai](https://example.com/map?q=1)");
    expect(markdown).toContain(
      "[Contribute](https://www.shadcn-labs.com/issues)"
    );
  });

  it("keeps visual blocks apart and drops never-shown or empty content", () => {
    expect(markdown).toContain("[Weekly Issue 1](https://news.test/1)");
    expect(markdown).toContain("Your logo here");
    expect(markdown).toContain("Wide screens");
    expect(markdown).not.toContain("Take this spot");
    expect(markdown).not.toContain("x.test/post");
  });

  it("removes headings whose content renders later", () => {
    expect(markdown).not.toContain("Audience");
    expect(markdown).not.toContain("### Live");
    expect(markdown).toContain("## Press");
  });

  it("rejects pages without a main element", () => {
    expect(() =>
      htmlPageToMarkdown(
        "<html><body></body></html>",
        new URL("https://x.test/")
      )
    ).toThrow(/<main>/u);
  });
});
