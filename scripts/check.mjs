#!/usr/bin/env node
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createStaticServer } from "./lib/static-server.mjs";
import { checkResearch } from "./research/check.mjs";
import { checkMotion } from "./research/motion-check.mjs";
import { checkOverview } from "./research/overview-check.mjs";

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

const EXTRA_MODULES = [
  "theme", "simulation-ui", "mc-test-app", "mc-test-charts", "mc-test-engine", "comparison-worker",
  "research", "research-math", "research-data", "motion", "motion-math", "motion-data", "overview"
].map(name => `public/scripts/${name}.js`);
const EXTRA_RESOURCES = [...EXTRA_MODULES, "public/styles/mc-test.css", "public/styles/research.css", "public/styles/motion.css", "public/styles/overview.css"];
const RESEARCH_SOURCES = ["build.mjs", "check.mjs", "summary.json", "README.md", "motion-build.mjs",
  "motion-check.mjs", "motion.json", "node-profile.json", "overview-check.mjs"].map(v => "scripts/research/"+v);
const FIGURES = ["fig1b", "fig1d", "fig2"].map(name => `public/assets/prl-2019-${name}.png`);
const REQUIRED_FILES = [
  ...EXTRA_RESOURCES,
  ...FIGURES,
  "public/mc-test/index.html",
  "public/research/index.html",
  "public/research/geometry/index.html",
  "public/research/motion/index.html",
  ...RESEARCH_SOURCES,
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
  "public/mc/index.html",
  "public/scripts/app.js",
  "public/scripts/diagram.js",
  "public/scripts/mc-app.js",
  "public/scripts/mc-charts.js",
  "public/scripts/mc-engine.js",
  "public/scripts/physics.js",
  "public/styles/main.css",
  "scripts/check.mjs",
  "scripts/check-deploy.mjs",
  "scripts/lib/static-server.mjs",
  "scripts/serve.mjs"
];

const HTML_PAGES = ["public/index.html", "public/mc/index.html", "public/mc-test/index.html", "public/research/index.html",
  "public/research/geometry/index.html", "public/research/motion/index.html", "public/404.html"];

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

await check("反应道与纯蒙卡抽样统计", async () => {
  const { REACTION_CHANNELS, deriveGeometry, getReactionChannel } = await import(
    pathToFileURL(path.join(publicDir, "scripts/physics.js")).href
  );
  const {
    buildMonteCarloCsv,
    computeGrazingTheta,
    evaluateTransferProbability,
    runMonteCarloSync,
    summarizeSimulation
  } = await import(
    pathToFileURL(path.join(publicDir, "scripts/mc-engine.js")).href
  );

  assert(REACTION_CHANNELS.length === 8, `应包含 8 条反应道，当前为 ${REACTION_CHANNELS.length}`);
  for (const ch of REACTION_CHANNELS) {
    assert(ch.projectileMass + ch.targetMass === ch.ejectileMass + ch.residueMass, `${ch.id}: 质量数不守恒`);
    assert(ch.projectileCharge + ch.targetCharge === ch.ejectileCharge + ch.residueCharge, `${ch.id}: 电荷数不守恒`);
    const samplePoint = deriveGeometry(8, 1.2, ch);
    assert(samplePoint.valid, `${ch.id}: 典型点应有效`);
    assert(samplePoint.thetaLab >= 0 && samplePoint.thetaLab <= 180, `${ch.id}: 出射角越界`);
  }

  const li6Ad = getReactionChannel("6Li_209Bi_d_alpha");
  const li6T3He = getReactionChannel("6Li_232Th_3He_t");
  assert(li6Ad.ejectile === "α" && li6T3He.ejectile === "t", "⁶Li 团簇反应道应区分 α+d 与 t+³He");
  const li7At = getReactionChannel("7Li_209Bi_t_alpha");
  assert(li6Ad.clusterKappa < li7At.clusterKappa && li7At.clusterKappa < li6T3He.clusterKappa,
    "团簇渐近衰减系数 κ 应随结合能单调递增 (α+d < α+t < t+³He)");

  const geomA = runMonteCarloSync({ totalEvents: 15000, seed: 12345, bSampling: "geometric", bMax: 25 });
  const geomB = runMonteCarloSync({ totalEvents: 15000, seed: 12345, bSampling: "geometric", bMax: 25 });
  assert(geomA.validCount === geomB.validCount && geomA.h2d[0] === geomB.h2d[0], "同种子同配置应精确可复现");

  const sumGeom = summarizeSimulation(geomA);
  const geomRatio = sumGeom.b.mean / 25;
  assert(Math.abs(geomRatio - 2 / 3) < 0.02, `2π|b| 抽样 ⟨b⟩/b_max 应接近 0.667，实际 ${geomRatio.toFixed(4)}`);

  const unif = runMonteCarloSync({
    totalEvents: 15000,
    seed: 12345,
    bSampling: "uniform",
    bMax: 25,
    dSampling: "uniform",
    dMin: -3,
    dMax: 3
  });
  const sumUnif = summarizeSimulation(unif);
  const unifRatio = sumUnif.b.mean / 25;
  assert(Math.abs(unifRatio - 0.5) < 0.02, `均匀 b 抽样 ⟨b⟩/b_max 应接近 0.500，实际 ${unifRatio.toFixed(4)}`);
  assert(Math.abs(sumUnif.d.mean) < 0.15, "对称均匀 d 均值应接近 0");

  const mathCutRun = runMonteCarloSync({
    totalEvents: 1000,
    seed: 7,
    bSampling: "uniform",
    bMax: 15,
    dSampling: "uniform",
    dMin: -20,
    dMax: -10
  });
  assert(mathCutRun.rejectedCount > 0, "D_f <= 0 极值应仅按数学定义域被剔除并统计");

  const csv = buildMonteCarloCsv(geomA);
  assert(csv.includes("h2d_theta_energy") && csv.includes("7Li_209Bi_t_alpha"), "CSV 导出应包含元信息与二维计数");
  const grazing = computeGrazingTheta({ channelId: "7Li_209Bi_t_alpha", labEnergy: 40.02 }, 0);
  assert(grazing && Number.isFinite(grazing.thetaLab) && grazing.thetaLab > 0 && grazing.thetaLab < 180,
    "应能计算出有效的 θ_grazing 参考角");

  const gausWeighted = runMonteCarloSync({
    totalEvents: 15000,
    seed: 12345,
    bSampling: "geometric",
    bMax: 25,
    pTrMode: "gaussian",
    grazingR0: 1.5,
    grazingSigmaD: 1.2
  });
  const sumGaus = summarizeSimulation(gausWeighted);
  assert(Math.abs(sumGaus.rawB.mean / 25 - 2 / 3) < 0.02, "启用 P_tr 时原始 b 抽样分布仍应保持 2π|b|");
  assert(Math.abs(sumGaus.b.mean - grazing.bg) < 1.5,
    `擦边高斯窗应把有效 ⟨b⟩ 拉近 b_g (${grazing.bg.toFixed(2)} fm)，实际 ${sumGaus.b.mean.toFixed(2)} fm`);

  const semiWeighted = runMonteCarloSync({
    totalEvents: 15000,
    seed: 12345,
    bSampling: "geometric",
    bMax: 25,
    pTrMode: "semiclassical",
    grazingR0: 1.5,
    absDiffuseness: 0.55
  });
  const sumSemi = summarizeSimulation(semiWeighted);
  assert(sumSemi.b.mean < 10 && sumSemi.meanWeight > 0 && sumSemi.meanWeight < 0.3,
    "半经典吸收×隧穿应压低远距散射并聚焦到擦边带");
  const pInnerG = evaluateTransferProbability(9.3, { pTrMode: "gaussian", grazingR0: 1.5, grazingSigmaD: 1.2 });
  const pInnerS = evaluateTransferProbability(9.3, { pTrMode: "semiclassical", grazingR0: 1.5, absDiffuseness: 0.55 });
  const pTailG = evaluateTransferProbability(16.0, { pTrMode: "gaussian", grazingR0: 1.5, grazingSigmaD: 1.2 });
  const pTailS = evaluateTransferProbability(16.0, { pTrMode: "semiclassical", grazingR0: 1.5, absDiffuseness: 0.55 });
  assert(pInnerS < pInnerG && pTailS > pTailG, "半经典 吸收×隧穿 应满足：内侧强吸收更陡、外侧隧穿拖尾更长");

  const weightedCsv = buildMonteCarloCsv(semiWeighted);
  assert(weightedCsv.includes("p_tr_mode=semiclassical"), "CSV 元信息应记录当前 P_tr 模式");
  return `8 反应道 · ⟨b⟩_eff(gaus/semi)=${sumGaus.b.mean.toFixed(2)}/${sumSemi.b.mean.toFixed(2)} fm · θ_gr=${grazing.thetaLab.toFixed(1)}°`;
});

await check("模拟分批计算一致性", async () => {
  const main = await import("../public/scripts/mc-engine.js");
  const comparison = await import("../public/scripts/mc-test-engine.js");
  for (const [create, step, run, options] of [
    [main.createSimulationState, main.runSimulationStep, main.runMonteCarloSync, { pTrMode: "semiclassical" }],
    ...["b", "di"].map(samplingMode => [
      comparison.createTestSimulationState, comparison.runTestSimulationStep,
      comparison.runTestMonteCarloSync, { samplingMode }
    ])
  ]) {
    const config = { ...options, totalEvents: 20000, seed: 1234 };
    const expected = run(config);
    const batched = create(config);
    while (batched.processed < batched.config.totalEvents) {
      const before = batched.processed;
      step(batched, 1500);
      assert(batched.processed > before, "分批计算未推进");
    }
    assert(batched.validCount + batched.rejectedCount === batched.processed, "事件统计不完整");
    assert(batched.h2d.every((count, index) => count === expected.h2d[index]), "分批计算改变了能角分布");
  }
  return "擦边加权、b 抽样、最近距离抽样";
});

await check("空间构型研究", checkResearch);
await check("反冲距离与内部动量", checkMotion);
await check("研究总览与跨篇导航", checkOverview);

await check("主导航与研究入口", async () => {
  for (const page of HTML_PAGES.filter(file => !file.endsWith("404.html"))) {
    const html = await readProjectFile(page);
    const nav = html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/)?.[0] ?? "";
    for(const url of ["/", "/mc/", "/mc-test/", "/research/"]) {
      assert(nav.includes('href="'+url+'"'), page + ": 缺少 " + url);
    }
    assert((nav.match(/aria-current="page"/g)||[]).length === 1, page + ": 当前页不唯一");
  }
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
    ...HTML_PAGES,
    ...EXTRA_RESOURCES,
    "public/styles/main.css",
    "public/scripts/app.js",
    "public/scripts/mc-app.js",
    "public/scripts/mc-charts.js",
    "public/scripts/mc-engine.js"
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
  const files = [
    ...HTML_PAGES,
    ...EXTRA_RESOURCES,
    "public/styles/main.css",
    "public/scripts/app.js",
    "public/scripts/mc-app.js",
    "public/scripts/mc-charts.js",
    "public/scripts/mc-engine.js",
    "public/scripts/physics.js"
  ];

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
    ...RESEARCH_SOURCES,
    "public/_headers",
    ...EXTRA_RESOURCES,
    "public/styles/main.css",
    "public/scripts/app.js",
    "public/scripts/diagram.js",
    "public/scripts/mc-app.js",
    "public/scripts/mc-charts.js",
    "public/scripts/mc-engine.js",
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
    { path: "/mc/", status: 200, type: "text/html", includes: "出射能量与角度分布" },
    { path: "/mc-test/", status: 200, type: "text/html", includes: "擦边转移与实验对照" },
    { path: "/research/", status: 200, type: "text/html", includes: "从锂核内部看激发能谱" },
    { path: "/research/geometry/", status: 200, type: "text/html", includes: "反冲距离 d 从哪里来" },
    { path: "/styles/overview.css", status: 200, type: "text/css" },
    { path: "/research/motion/", status: 200, type: "text/html", includes: "反冲距离与费米运动" },
    { path: "/styles/motion.css", status: 200, type: "text/css" },
    { path: "/scripts/research/motion.json", status: 404, type: "text/html" },
    { path: "/scripts/research/node-profile.json", status: 404, type: "text/html" },
    { path: "/styles/research.css", status: 200, type: "text/css" },
    { path: "/scripts/research/summary.json", status: 404, type: "text/html" },
    ...EXTRA_MODULES.map(file => ({ path: file.slice(6), status: 200, type: "text/javascript" })),
    ...FIGURES.map(file => ({ path: file.slice(6), status: 200, type: "image/png" })),
    { path: "/styles/mc-test.css", status: 200, type: "text/css" },
    { path: "/404.html", status: 200, type: "text/html", includes: "404" },
    { path: "/styles/main.css", status: 200, type: "text/css" },
    { path: "/scripts/app.js", status: 200, type: "text/javascript" },
    { path: "/scripts/diagram.js", status: 200, type: "text/javascript" },
    { path: "/scripts/mc-app.js", status: 200, type: "text/javascript" },
    { path: "/scripts/mc-charts.js", status: 200, type: "text/javascript" },
    { path: "/scripts/mc-engine.js", status: 200, type: "text/javascript" },
    { path: "/scripts/physics.js", status: 200, type: "text/javascript" },
    { path: "/favicon.svg", status: 200, type: "image/svg+xml" },
    { path: "/_headers", status: 404 },
    { path: "/missing-page", status: 404, type: "text/html", includes: "404" }
  ];

  try {
    for (const testCase of cases) {
      const response = await fetch(base + testCase.path).catch(error => {
        throw new Error(`${testCase.path}: ${error.cause?.message ?? error.message}`);
      });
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
      } else {
        const body = await response.arrayBuffer();
        if (testCase.status === 200) assert(body.byteLength > 0, `${testCase.path}: 响应为空`);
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

