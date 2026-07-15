import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = "content";
const PY_LANGS = new Set(["python", "py", "python3"]);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(full)));
    else if (e.name.endsWith(".md")) files.push(full);
  }
  return files;
}

function extractBlocks(source) {
  const lines = source.split(/\r?\n/);
  const blocks = [];
  let inFence = false;
  let fenceChar = "";
  let lang = "";
  let startLine = 0;
  let buf = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (!inFence && m) {
      inFence = true;
      fenceChar = m[2][0];
      lang = m[3].trim().split(/\s+/)[0].toLowerCase();
      startLine = i + 2; // first line of code content (1-based)
      buf = [];
    } else if (inFence && m && m[2][0] === fenceChar && m[3].trim() === "") {
      blocks.push({ lang, code: buf.join("\n"), startLine });
      inFence = false;
      lang = "";
    } else if (inFence) {
      buf.push(line);
    }
  }
  return blocks;
}

function validatePython(code) {
  const res = spawnSync(
    "python3",
    ["-c", "import sys, ast; ast.parse(sys.stdin.read())"],
    { input: code, encoding: "utf8" }
  );
  if (res.error) {
    return { ok: false, error: "python3 not available: " + res.error.message, fatal: true };
  }
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || "").trim() };
  }
  return { ok: true };
}

function checkIndentation(code) {
  const lines = code.split("\n");
  let usesTab = false;
  let usesSpace = false;
  for (const line of lines) {
    const indent = line.match(/^[ \t]+/);
    if (!indent) continue;
    if (indent[0].includes("\t")) usesTab = true;
    if (indent[0].includes(" ")) usesSpace = true;
  }
  if (usesTab && usesSpace) {
    return "mixed tabs and spaces in indentation";
  }
  return null;
}

async function main() {
  const files = await walk(ROOT);
  let total = 0;
  let checked = 0;
  const failures = [];

  for (const file of files) {
    const source = await readFile(file, "utf8");
    const blocks = extractBlocks(source);
    for (const b of blocks) {
      total++;
      if (!PY_LANGS.has(b.lang)) continue;
      checked++;

      const indentIssue = checkIndentation(b.code);
      if (indentIssue) {
        failures.push(`${file}:${b.startLine} — ${indentIssue}`);
      }

      const result = validatePython(b.code);
      if (result.fatal) {
        console.error("QA aborted: " + result.error);
        process.exit(2);
      }
      if (!result.ok) {
        failures.push(`${file}:${b.startLine} — invalid Python:\n    ${result.error.replace(/\n/g, "\n    ")}`);
      }
    }
  }

  if (failures.length) {
    console.error(`\nCode-block QA FAILED (${failures.length} issue(s)):\n`);
    for (const f of failures) console.error("  • " + f + "\n");
    process.exit(1);
  }

  console.log(
    `Code-block QA passed: ${checked} Python block(s) validated (of ${total} total fenced block(s)) across ${files.length} files.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
