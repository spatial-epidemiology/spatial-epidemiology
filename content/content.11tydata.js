function firstHeading(raw) {
  const m = (raw || "").match(/^#\s+(.+?)\s*#*\s*$/m);
  return m ? m[1].trim() : null;
}

function firstParagraph(raw) {
  const lines = (raw || "").split(/\r?\n/);
  const out = [];
  let started = false;
  for (const line of lines) {
    const t = line.trim();
    if (!started) {
      // skip until we pass the H1 and reach the first prose paragraph
      if (t.startsWith("#") || t === "") continue;
      started = true;
      out.push(t);
    } else {
      if (t === "" || t.startsWith("#") || t.startsWith("```")) break;
      out.push(t);
    }
  }
  return out.join(" ");
}

function stripMarkdown(s) {
  return (s || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(s, n = 158) {
  if (!s) return s;
  if (s.length <= n) return s;
  return s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
}

export default {
  layout: "layouts/content.njk",
  permalink: (data) =>
    data.page.filePathStem.replace(/^\/content/, "").replace(/\/index$/, "") + "/",
  eleventyComputed: {
    title: (data) => firstHeading(data.page.rawInput) || data.title || data.page.fileSlug,
    pageTitle: (data) => {
      if (data.titleOverride) return data.titleOverride;
      let t = firstHeading(data.page.rawInput) || data.title || data.page.fileSlug;
      if (t.includes(":")) t = t.split(":")[0];
      return t.replace(/^production[- ]?(grade|ready)\s+/i, "").trim();
    },
    pageDescription: (data) =>
      truncate(stripMarkdown(firstParagraph(data.page.rawInput))) || data.site.description,
    hasMath: (data) => /\$/.test(data.page.rawInput || "")
  }
};
