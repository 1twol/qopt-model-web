#!/usr/bin/env node
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAX_FILES = 20000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const IGNORED_DIRS = new Set([".git", "node_modules"]);
const IGNORED_FILES = new Set([".DS_Store"]);

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function parseToml(text) {
  const result = {};

  for (const line of text.split("\n")) {
    const match = line.match(/^\s*([A-Za-z0-9_-]+)\s*=\s*"([^"]*)"\s*$/);
    if (match) {
      result[match[1]] = match[2];
    }
  }

  return result;
}

const configText = await readFile(path.join(projectRoot, "wrangler.toml"), "utf8");
const config = parseToml(configText);
assert(config.name === "qopt-model-web", "wrangler.toml: name 必须为 qopt-model-web");
assert(config.pages_build_output_dir, "wrangler.toml: 缺少 pages_build_output_dir");

const outputDir = path.resolve(projectRoot, config.pages_build_output_dir);
const relativeOutput = path.relative(projectRoot, outputDir);
assert(!relativeOutput.startsWith(".."), "pages_build_output_dir 必须位于仓库内");
assert(relativeOutput === "public", `pages_build_output_dir 必须为 public，当前为 ${relativeOutput}`);

for (const file of ["index.html", "404.html", "_headers", "styles/main.css", "scripts/app.js",
  "research/index.html", "styles/overview.css", "scripts/overview.js", "research/geometry/index.html",
  "styles/research.css", "scripts/research.js", "scripts/research-math.js",
  "scripts/research-data.js", "research/motion/index.html", "styles/motion.css",
  "scripts/motion.js", "scripts/motion-math.js", "scripts/motion-data.js"]) {
  const info = await stat(path.join(outputDir, file)).catch(() => null);
  assert(info?.isFile(), `缺少部署文件：public/${file}`);
}

let count = 0;
let totalBytes = 0;

async function walk(dir, base = "") {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) {
        continue;
      }
      await walk(path.join(dir, entry.name), base ? `${base}/${entry.name}` : entry.name);
      continue;
    }

    if (IGNORED_FILES.has(entry.name)) {
      continue;
    }

    const filePath = path.join(dir, entry.name);
    const info = await stat(filePath);
    const relativePath = base ? `${base}/${entry.name}` : entry.name;
    assert(info.size <= MAX_FILE_BYTES, `${relativePath} 超过 25 MiB`);
    count += 1;
    totalBytes += info.size;
  }
}

await walk(outputDir);
assert(count <= MAX_FILES, `文件数 ${count} 超过 ${MAX_FILES}`);

console.log(
  `✓ Pages 部署预检通过：${count} 个文件，${(totalBytes / 1024).toFixed(1)} KiB`
);

