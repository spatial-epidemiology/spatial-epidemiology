import syntaxHighlight from "@11ty/eleventy-plugin-syntaxhighlight";
import anchor from "markdown-it-anchor";
import katex from "@traptitech/markdown-it-katex";
import taskLists from "markdown-it-task-lists";
import { DateTime } from "luxon";

const SECTION_ORDER = [
  "spatial-epidemiology-fundamentals-data-standards",
  "disease-clustering-spatial-statistical-modeling",
  "healthcare-access-network-analysis-automation",
  "environmental-exposure-and-risk-surface-modeling",
  "privacy-preserving-spatial-analytics",
  "surveillance-pipeline-automation-and-data-quality"
];

const segs = (url) => url.split("/").filter(Boolean);
const depth = (url) => segs(url).length;

export default function (eleventyConfig) {
  // ---- Passthrough copy (self-hosted assets only — no external CDNs) ----
  eleventyConfig.addPassthroughCopy("assets");
  eleventyConfig.addPassthroughCopy("favicon.ico");
  eleventyConfig.addPassthroughCopy("704ae86d6421a30135b34f51a76e175c.txt");
  eleventyConfig.addPassthroughCopy({
    "node_modules/katex/dist/katex.min.css": "assets/vendor/katex/katex.min.css",
    "node_modules/katex/dist/fonts": "assets/vendor/katex/fonts"
  });

  eleventyConfig.addWatchTarget("assets/");

  // ---- Syntax highlighting (PrismJS, server-side) ----
  eleventyConfig.addPlugin(syntaxHighlight);

  // ---- Markdown pipeline ----
  eleventyConfig.amendLibrary("md", (md) => {
    md.set({ html: true, linkify: false, typographer: true });

    md.use(anchor, {
      tabIndex: false,
      slugify: (s) =>
        s
          .trim()
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .replace(/\s+/g, "-")
    });

    md.use(katex, { throwOnError: false, errorColor: "#cc0000" });
    md.use(taskLists, { enabled: true, label: true, labelAfter: false });

    // Responsive tables: wrap in a horizontally scrollable container.
    md.renderer.rules.table_open = () => '<div class="table-scroll"><table>';
    md.renderer.rules.table_close = () => "</table></div>";
  });

  // ---- Keyboard-focusable scrollable regions (WCAG 2.1.1): code blocks and
  // wide tables can scroll horizontally, so they must be reachable by keyboard.
  // Add tabindex="0" (+ a group role/label) to the scrollable elements. ----
  eleventyConfig.addTransform("focusableScrollRegions", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) return content;
    let out = content.replace(
      /<pre(?![^>]*\btabindex=)([^>]*\bclass="[^"]*language-[^"]*"[^>]*)>/g,
      '<pre$1 tabindex="0" role="region" aria-label="Code block">'
    );
    out = out.replace(
      /<div class="table-scroll">/g,
      '<div class="table-scroll" tabindex="0" role="region" aria-label="Table">'
    );
    return out;
  });

  // ---- FAQ accordions: convert an "FAQ"/"Frequently Asked Questions" section
  // (h2 followed by h3 question + answer blocks) into <details> accordions. ----
  eleventyConfig.addTransform("faqAccordions", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) return content;
    if (!/<h2[^>]*>\s*(faq|frequently asked questions)\s*<\/h2>/i.test(content)) return content;

    return content.replace(
      /(<h2[^>]*>\s*(?:faq|frequently asked questions)\s*<\/h2>)([\s\S]*?)(?=<h2|<\/main|<footer|$)/i,
      (whole, heading, body) => {
        const items = body.split(/(?=<h3)/i).filter((s) => /<h3/i.test(s));
        if (!items.length) return whole;
        const accordions = items
          .map((item) => {
            const q = item.replace(/^<h3[^>]*>([\s\S]*?)<\/h3>[\s\S]*$/i, "$1").trim();
            const a = item.replace(/^<h3[^>]*>[\s\S]*?<\/h3>/i, "").trim();
            return `<details class="faq-item"><summary><span class="faq-q">${q}</span></summary><div class="faq-answer">${a}</div></details>`;
          })
          .join("\n");
        return `${heading}\n<div class="faq">${accordions}</div>`;
      }
    );
  });

  // ---- Collections ----
  eleventyConfig.addCollection("contentPages", (api) =>
    api
      .getAll()
      .filter((item) => item.data.layout === "layouts/content.njk" && item.url)
      .sort((a, b) => a.url.localeCompare(b.url))
  );

  // ---- Navigation filters ----
  eleventyConfig.addFilter("topSections", (pages) =>
    (pages || [])
      .filter((p) => depth(p.url) === 1)
      .sort((a, b) => {
        const ai = SECTION_ORDER.indexOf(segs(a.url)[0]);
        const bi = SECTION_ORDER.indexOf(segs(b.url)[0]);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      })
  );

  // Deepest "how-to" articles (URL depth 3) — the strongest hands-on pages.
  eleventyConfig.addFilter("leafArticles", (pages) =>
    (pages || [])
      .filter((p) => depth(p.url) === 3)
      .sort((a, b) => {
        const ai = SECTION_ORDER.indexOf(segs(a.url)[0]);
        const bi = SECTION_ORDER.indexOf(segs(b.url)[0]);
        if (ai !== bi) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        return a.url.localeCompare(b.url);
      })
  );

  eleventyConfig.addFilter("childrenOf", (pages, url) => {
    const d = depth(url);
    return (pages || [])
      .filter((p) => p.url !== url && p.url.startsWith(url) && depth(p.url) === d + 1)
      .sort((a, b) => (a.data.title || "").localeCompare(b.data.title || ""));
  });

  eleventyConfig.addFilter("parentOf", (pages, url) => {
    const s = segs(url);
    if (s.length <= 1) return null;
    const parentUrl = "/" + s.slice(0, -1).join("/") + "/";
    return (pages || []).find((p) => p.url === parentUrl) || null;
  });

  eleventyConfig.addFilter("siblingsOf", (pages, url) => {
    const s = segs(url);
    if (s.length <= 1) return [];
    const parentUrl = "/" + s.slice(0, -1).join("/") + "/";
    const d = depth(url);
    return (pages || [])
      .filter((p) => p.url !== url && p.url.startsWith(parentUrl) && depth(p.url) === d)
      .sort((a, b) => (a.data.title || "").localeCompare(b.data.title || ""));
  });

  eleventyConfig.addFilter("breadcrumbs", (pages, url) => {
    const crumbs = [];
    let acc = "";
    for (const s of segs(url)) {
      acc += "/" + s;
      const u = acc + "/";
      const page = (pages || []).find((p) => p.url === u);
      crumbs.push({ url: u, title: page ? page.data.title : s });
    }
    return crumbs;
  });

  eleventyConfig.addFilter("sectionRoot", (url) => "/" + (segs(url)[0] || "") + "/");

  eleventyConfig.addFilter("findByUrl", (pages, url) =>
    (pages || []).find((p) => p.url === url) || null
  );

  // ---- Misc filters ----
  eleventyConfig.addFilter("year", () => DateTime.now().toFormat("yyyy"));
  eleventyConfig.addFilter("isoDate", (d) =>
    DateTime.fromJSDate(d || new Date()).toISODate()
  );
  eleventyConfig.addFilter("absUrl", function (url) {
    const base = (this.ctx?.site?.url || "").replace(/\/$/, "");
    return base + url;
  });

  return {
    dir: { input: ".", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    templateFormats: ["njk", "md", "11ty.js"]
  };
}
