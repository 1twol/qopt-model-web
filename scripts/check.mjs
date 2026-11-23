#!/usr/bin/env node
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createStaticServer } from "./lib/static-server.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(projectRoot, "public");
const results = [];

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ ok: true, name, detail });
  } catch (error) {
    results.push({
      ok: false,
      name,
      detail: error instanceof Error ? error.message : String(error)
    });
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function readProjectFile(relativePath) {
  return readFile(path.join(projectRoot, relativePath), "utf8");
}

const REQUIRED_FILES = [
  ".editorconfig",
  ".github/workflows/ci.yml",
  ".gitignore",
  "AGENTS.md",
  "CHANGELOG.md",
  "README.md",
  "wrangler.toml",
  "docs/ARCHITECTURE.md",
  "docs/CONTENT.md",
  "docs/DEPLOYMENT.md",
  "docs/TESTING.md",
  "package.json",
  "public/404.html",
  "public/_headers",
  "public/favicon.svg",
  "public/index.html",
  "public/scripts/app.js",
  "public/scripts/diagram.js",
  "public/scripts/physics.js",
  "public/styles/main.css",
  "scripts/check.mjs",
  "scripts/check-deploy.mjs",
  "scripts/lib/static-server.mjs",
  "scripts/serve.mjs"
];

const HTML_PAGES = ["public/index.html", "public/404.html"];

await check("必需文件存在且非空", async () => {
  for (const relativePath of REQUIRED_FILES) {
    const filePath = path.join(projectRoot, relativePath);
    let info;

    try {
      info = await stat(filePath);
    } catch {
      throw new Error(`缺少文件：${relativePath}`);
    }

    assert(info.isFile(), `不是文件：${relativePath}`);
    assert(info.size > 0, `文件为空：${relativePath}`);
  }

  return `${REQUIRED_FILES.length} 个文件`;
});

await check("package.json 元数据", async () => {
  const pkg = JSON.parse(await readProjectFile("package.json"));
  assert(pkg.name === "qopt-model-web", "name 必须为 qopt-model-web");
  assert(pkg.private === true, "private 必须为 true");
  assert(pkg.engines?.node, "缺少 engines.node");
  assert(pkg.devDependencies?.wrangler, "缺少 wrangler devDependency");
  assert(!pkg.devDependencies?.cf, "不应再依赖 cf CLI");

  for (const script of ["dev", "dev:pages", "test", "deploy:dry", "deploy"]) {
    assert(typeof pkg.scripts?.[script] === "string", `缺少 npm script：${script}`);
  }

  return pkg.name;
});

await check("wrangler.toml Pages 配置", async () => {
  const config = await readProjectFile("wrangler.toml");
  assert(/^\s*name\s*=\s*"qopt-model-web"\s*$/m.test(config), "name 必须为 qopt-model-web");
  assert(
    /^\s*pages_build_output_dir\s*=\s*"\.\/public"\s*$/m.test(config),
    "pages_build_output_dir 必须为 ./public"
  );
  return "Pages + public";
});

await check("反冲距离物理读数", async () => {
  const { deriveGeometry, nuclearRadius } = await import(pathToFileURL(path.join(publicDir, "scripts/physics.js")).href);
  const symmetric = deriveGeometry(8, 1.2);
  const mirrored = deriveGeometry(-8, 1.2);
  const headOn = deriveGeometry(0, 1.2);
  assert(Math.abs(symmetric.di - mirrored.di) < 1e-9, "±b 的 D_i 应相同");
  assert(Math.abs(symmetric.qOpt - mirrored.qOpt) < 1e-9, "±b 的 Q_opt 应相同");
  assert(Math.abs(symmetric.df - symmetric.di - 1.2) < 1e-9, "D_f 必须等于 D_i + d");
  assert(Math.abs(headOn.di - 2 * headOn.ai) < 1e-9, "b=0 时 D_i 应等于 2a_i");
  assert(symmetric.alphaEnergy > 0 && symmetric.alphaEnergy < 40.02, "出射 α 能量应在物理范围内");
  assert(Math.abs(nuclearRadius(3) - 1.7591) < 1e-9, "t 半径应使用电荷半径参考值");
  assert(Math.abs(nuclearRadius(4) - 1.6785) < 1e-9, "α 半径应使用电荷半径参考值");
  assert(Math.abs(nuclearRadius(7) - 2.39) < 1e-9, "⁷Li 半径应使用电荷半径参考值");
  assert(Math.abs(nuclearRadius(209) - 5.51) < 1e-9, "²⁰⁹Bi 半径应使用电荷半径参考值");
  return `${symmetric.di.toFixed(2)} fm / ${symmetric.qOpt.toFixed(2)} MeV`;
});

await check("HTML 基本结构", async () => {
  for (const page of HTML_PAGES) {
    const html = await readProjectFile(page);
    assert(/^<!doctype html>/i.test(html.trim()), `${page}: 缺少 doctype`);
    assert(/<html[^>]*\blang="[^"]+"/i.test(html), `${page}: 缺少 lang`);
    assert(/<meta[^>]+name="viewport"/i.test(html), `${page}: 缺少 viewport`);
    assert(/<title>[^<]+<\/title>/i.test(html), `${page}: 缺少 title`);
    assert(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), `${page}: 存在内联 script`);
    assert(!/<style[\s>]/i.test(html), `${page}: 存在内联 style`);
    assert(!/<[^>]+\son[a-z]+\s*=/i.test(html), `${page}: 存在内联事件处理器`);
  }

  return `${HTML_PAGES.length} 个页面`;
});

await check("无外部运行时资源", async () => {
  const files = [
    "public/index.html",
    "public/404.html",
    "public/styles/main.css",
    "public/scripts/app.js"
  ];

  for (const file of files) {
    const text = await readProjectFile(file);
    const externalReferences = [...text.matchAll(/<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)\s*=\s*["']https?:\/\//gi)];
    for (const [tag] of externalReferences) {
      if (/^<link\b/i.test(tag)) {
        assert(!/\brel="(?:stylesheet|preload|modulepreload|icon)"/i.test(tag), `${file}: 引用了外部运行时资源`);
      } else {
        throw new Error(`${file}: 引用了外部运行时资源`);
      }
    }
    assert(!/url\(\s*["']?https?:\/\//i.test(text), `${file}: CSS 引用了外部 URL`);
  }

  return "仅同源运行时资源";
});

await check("本地引用完整", async () => {
  for (const page of HTML_PAGES) {
    const html = await readProjectFile(page);
    const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/gi)].map((match) => match[1]);

    for (const ref of refs) {
      if (/^(?:#|mailto:|tel:|data:|javascript:)/i.test(ref)) {
        continue;
      }

      const clean = decodeURIComponent(ref.split("#")[0].split("?")[0]);
      if (/^https?:\/\//i.test(clean)) {
        continue;
      }
      if (!clean) {
        continue;
      }

      const pageRelative = page.slice("public/".length);
      let target = clean.startsWith("/")
        ? clean.slice(1)
        : path.posix.normalize(path.posix.join(path.posix.dirname(pageRelative), clean));

      if (target === "") {
        target = "index.html";
      }

      if (target.endsWith("/")) {
        target += "index.html";
      }

      try {
        const info = await stat(path.join(publicDir, target));
        assert(info.isFile(), `${page}: 引用不是文件 ${ref}`);
      } catch {
        throw new Error(`${page}: 引用不存在 ${ref}`);
      }
    }
  }

  return "全部命中";
});

await check("无旧页面复制", async () => {
  const forbidden = ["Qopt_d_model", "Qopt_monte_carlo", "Breakup_model", "Qopt_model.html"];
  const files = [...HTML_PAGES, "public/styles/main.css", "public/scripts/app.js"];

  for (const file of files) {
    const text = await readProjectFile(file);
    for (const token of forbidden) {
      assert(!text.includes(token), `${file}: 出现旧页面标识 ${token}`);
    }
  }

  return "独立实现";
});

await check("安全响应头", async () => {
  const headers = await readProjectFile("public/_headers");
  const required = [
    "Content-Security-Policy",
    "default-src 'self'",
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy"
  ];

  for (const header of required) {
    assert(headers.includes(header), `_headers 缺少 ${header}`);
  }

  return "CSP + 基础安全头";
});

await check("无密钥特征", async () => {
  const files = [
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "package.json",
    "wrangler.toml",
    ".github/workflows/ci.yml",
    "docs/ARCHITECTURE.md",
    "docs/CONTENT.md",
    "docs/DEPLOYMENT.md",
    "docs/TESTING.md",
    ...HTML_PAGES,
    "public/_headers",
    "public/styles/main.css",
    "public/scripts/app.js",
    "public/scripts/diagram.js",
    "public/scripts/physics.js",
    "scripts/check.mjs",
    "scripts/check-deploy.mjs",
    "scripts/serve.mjs",
    "scripts/lib/static-server.mjs"
  ];

  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\bgh[pousr]_[A-Za-z0-9]{20,}/,
    /\bsk-[A-Za-z0-9]{20,}/,
    /CLOUDFLARE_API_TOKEN\s*=\s*["'][^"']+["']/
  ];

  for (const file of files) {
    const text = await readProjectFile(file);
    for (const pattern of patterns) {
      assert(!pattern.test(text), `${file}: 命中密钥特征`);
    }
  }

  return "未发现密钥";
});

await check("本地 HTTP 冒烟", async () => {
  const server = createStaticServer({ root: publicDir });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;

  const cases = [
    { path: "/", status: 200, type: "text/html", includes: "Qopt Model" },
    { path: "/404.html", status: 200, type: "text/html", includes: "404" },
    { path: "/styles/main.css", status: 200, type: "text/css" },
    { path: "/scripts/app.js", status: 200, type: "text/javascript" },
    { path: "/scripts/diagram.js", status: 200, type: "text/javascript" },
    { path: "/scripts/physics.js", status: 200, type: "text/javascript" },
    { path: "/favicon.svg", status: 200, type: "image/svg+xml" },
    { path: "/_headers", status: 404 },
    { path: "/missing-page", status: 404, type: "text/html", includes: "404" }
  ];

  try {
    for (const testCase of cases) {
      const response = await fetch(base + testCase.path);
      assert(
        response.status === testCase.status,
        `${testCase.path}: 期望 ${testCase.status}，实际 ${response.status}`
      );

      if (testCase.type) {
        const contentType = response.headers.get("content-type") ?? "";
        assert(
          contentType.startsWith(testCase.type),
          `${testCase.path}: Content-Type 期望 ${testCase.type}，实际 ${contentType}`
        );
      }

      if (testCase.includes) {
        const body = await response.text();
        assert(body.includes(testCase.includes), `${testCase.path}: 响应缺少 ${testCase.includes}`);
      }
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  return `${cases.length} 个请求`;
});

for (const result of results) {
  const mark = result.ok ? "✓" : "✗";
  const suffix = result.detail ? ` — ${result.detail}` : "";
  console.log(`${mark} ${result.name}${suffix}`);
}

const failed = results.filter((result) => !result.ok);
console.log("");
console.log(`${results.length - failed.length}/${results.length} 项通过`);

if (failed.length > 0) {
  process.exit(1);
}

