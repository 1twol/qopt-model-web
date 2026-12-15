import { deriveGeometry } from "./physics.js";
import {
  DEFAULT_EX_BIN_WIDTH,
  DEFAULT_TEST_CONFIG,
  buildAngularDistribution,
  buildExcitationCsv,
  buildExcitationDistribution,
  buildMainShapeDescriptors,
  buildTestMonteCarloCsv,
  compareTestSamplingMethods,
  computeTestAnalyticCurve,
  createTestSimulationState,
  normalizeExcitationBinWidth,
  normalizeTestConfig,
  runTestSimulationStep,
  summarizeTestSimulation
} from "./mc-test-engine.js";
import { exportCanvasPng, renderHeatmapCanvas } from "./mc-charts.js";
import {
  renderAngularHistogram,
  renderExcitationHistogram,
  renderMethodComparisonHistogram,
  renderSamplingHistogram
} from "./mc-test-charts.js";

const byId = (id) => document.getElementById(id);
const inputs = {
  labEnergy: byId("test-elab"),
  grazingR0: byId("test-r0"),
  bSigma: byId("test-bsigma"),
  diCenter: byId("test-dicenter"),
  diSigma: byId("test-disigma"),
  dMean: byId("test-dmean"),
  dSigma: byId("test-dsigma"),
  seed: byId("test-seed")
};
const samplingButtons = document.querySelectorAll("[data-test-sampling]");
const eventButtons = document.querySelectorAll("[data-test-events]");
const scaleButtons = document.querySelectorAll("[data-test-scale]");
const heatmapCanvas = byId("test-heatmap");
const BATCH_SIZE = 10000;

const ui = {
  samplingMode: DEFAULT_TEST_CONFIG.samplingMode,
  totalEvents: DEFAULT_TEST_CONFIG.totalEvents,
  scaleMode: "log",
  exBinWidth: DEFAULT_EX_BIN_WIDTH,
  showCurves: true,
  paused: false,
  hoverBin: null
};
let simulation = null;
let curveD0 = [];
let curveZero = [];
let grazingTheta = null;
let lastPlotMetrics = null;
let animationFrame = null;
let restartTimer = null;
let resizeTimer = null;

function formatNumber(value) {
  return Number(value).toLocaleString("en-US");
}

function finiteText(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "--";
}

function readConfig() {
  return {
    labEnergy: Number(inputs.labEnergy.value),
    grazingR0: Number(inputs.grazingR0.value),
    samplingMode: ui.samplingMode,
    bSigma: Number(inputs.bSigma.value),
    diCenter: Number(inputs.diCenter.value),
    diSigma: Number(inputs.diSigma.value),
    dMean: Number(inputs.dMean.value),
    dSigma: Number(inputs.dSigma.value),
    seed: Number(inputs.seed.value),
    totalEvents: ui.totalEvents
  };
}

function setPills(element, values) {
  element.replaceChildren(...values.map((value) => {
    const pill = document.createElement("span");
    pill.className = "mc-meta-pill";
    pill.textContent = value;
    return pill;
  }));
}

function syncControls() {
  samplingButtons.forEach((button) => {
    const selected = button.dataset.testSampling === ui.samplingMode;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  eventButtons.forEach((button) => {
    const selected = Number(button.dataset.testEvents) === ui.totalEvents;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  scaleButtons.forEach((button) => {
    const selected = button.dataset.testScale === ui.scaleMode;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  byId("test-b-fields").classList.toggle("mc-hidden", ui.samplingMode !== "b");
  byId("test-di-fields").classList.toggle("mc-hidden", ui.samplingMode !== "di");
  byId("test-toggle-curves").classList.toggle("is-selected", ui.showCurves);
  byId("test-toggle-curves").setAttribute("aria-pressed", String(ui.showCurves));
}

function updateGrazingReadout(config) {
  const contactTheta = 2 * Math.atan(config.ai / config.grazingB) * 180 / Math.PI;
  byId("test-b-center").textContent = `${config.grazingB.toFixed(2)} fm`;
  setPills(byId("test-grazing-readout"), [
    `D_i,g = ${config.grazingRadius.toFixed(2)} fm`,
    `b_g = ${config.grazingB.toFixed(2)} fm`,
    `θ_contact,cm = ${contactTheta.toFixed(2)}°`,
    `2a_i = ${(2 * config.ai).toFixed(2)} fm`
  ]);
  byId("test-stage-heading").textContent = `${config.channel.label} · E_lab = ${config.labEnergy.toFixed(2)} MeV`;
  byId("test-flow-sampling").textContent = config.samplingMode === "b"
    ? `b ~ N(${config.grazingB.toFixed(2)}, ${config.bSigma.toFixed(2)}²) fm`
    : `D_i ~ N(${config.diCenter.toFixed(2)}, ${config.diSigma.toFixed(2)}²) fm`;
}

function drawHeatmap() {
  if (!simulation) return;
  lastPlotMetrics = renderHeatmapCanvas(heatmapCanvas, simulation, {
    scaleMode: ui.scaleMode,
    showCurves: ui.showCurves,
    curveD0,
    curveZero,
    grazingTheta,
    grazingLabel: grazingTheta === null ? "擦边参考 α 出射角 θ_α,g(d₀)" : `θ_α,g(d₀) = ${grazingTheta.toFixed(1)}°`,
    hoverBin: ui.hoverBin
  });
}

function renderCharts() {
  if (!simulation) return;
  const { config } = simulation;
  const { grid } = config;
  const summary = summarizeTestSimulation(simulation);
  const hasInvalid = summary.rejectedCount > 0;
  drawHeatmap();

  byId("test-sampling-note").textContent = hasInvalid
    ? "橙色为具有有效运动学解的样本，红色为落在无物理意义区域的样本；两色堆叠高度对应该 bin 的全部抽样数。"
    : "本组抽样均具有有效运动学解，因此每幅图只显示一条高斯抽样分布，不再叠加含义重复的曲线。";
  byId("test-rejections").hidden = !hasInvalid;

  const primaryIsB = config.samplingMode === "b";
  const primaryRaw = primaryIsB ? summary.rawB : summary.rawDi;
  const primaryCenter = primaryIsB ? config.grazingB : config.diCenter;
  const primarySigma = primaryIsB ? config.bSigma : config.diSigma;
  const primaryName = primaryIsB ? "b" : "D_i";
  byId("test-primary-title").textContent = primaryIsB ? "图 2(a) · 碰撞参数 b 的抽样分布" : "图 2(a) · 最近距离 D_i 的抽样分布";
  byId("test-primary-meta").textContent = `N = ${formatNumber(primaryRaw.count)}`;
  byId("test-primary-input").textContent = primaryIsB
    ? `输入：中心 b₀ = ${finiteText(primaryCenter)} fm · σ_b = ${finiteText(primarySigma)} fm`
    : `输入：中心 D_i,0 = ${finiteText(primaryCenter)} fm · σ_Di = ${finiteText(primarySigma)} fm`;
  byId("test-primary-output").textContent = `抽样：均值 ⟨${primaryName}⟩ = ${finiteText(primaryRaw.mean, 3)} fm · 标准差 σ = ${finiteText(primaryRaw.std, 3)} fm`;
  renderSamplingHistogram(
    byId("test-hist-primary"),
    primaryIsB ? simulation.bBins : simulation.diBins,
    primaryIsB ? simulation.rejectedBBins : simulation.rejectedDiBins,
    {
      hasInvalid,
      min: primaryIsB ? grid.bMin : grid.diMin,
      max: primaryIsB ? grid.bMax : grid.diMax,
      xLabel: primaryIsB ? "碰撞参数 b (fm)" : "入射最近距离 D_i (fm)",
      referenceValue: primaryCenter,
      referenceLabel: primaryIsB ? `b_g ${config.grazingB.toFixed(2)}` : `峰位 ${config.diCenter.toFixed(2)}`
    }
  );

  byId("test-d-meta").textContent = `N = ${formatNumber(summary.rawD.count)}`;
  byId("test-d-input").textContent = `输入：中心 d₀ = ${finiteText(config.dMean)} fm · σ_d = ${finiteText(config.dSigma)} fm`;
  byId("test-d-output").textContent = `抽样：均值 ⟨d⟩ = ${finiteText(summary.rawD.mean, 3)} fm · 标准差 σ = ${finiteText(summary.rawD.std, 3)} fm`;
  renderSamplingHistogram(byId("test-hist-d"), simulation.dBins, simulation.rejectedDBins, {
    hasInvalid,
    min: grid.dMin,
    max: grid.dMax,
    xLabel: "反冲距离 d (fm)",
    referenceValue: config.dMean,
    referenceLabel: `d₀ ${config.dMean.toFixed(2)}`
  });

  const distribution = buildExcitationDistribution(simulation, ui.exBinWidth);
  const exShape = buildMainShapeDescriptors(distribution.bins, distribution.qMin, distribution.binWidth);
  byId("test-ex-binwidth").value = String(distribution.binWidth);
  byId("test-ex-meta").textContent = `Q_pk = ${finiteText(exShape.peakX)} MeV · FWHM = ${finiteText(exShape.fwhm)} MeV`;
  byId("test-ex-shape").textContent = `Q_L = ${finiteText(exShape.leftX)} MeV · Q_R = ${finiteText(exShape.rightX)} MeV · E_x,pk = ${finiteText(distribution.qgg - exShape.peakX)} MeV`;
  renderExcitationHistogram(byId("test-hist-ex"), distribution, {
    referenceEx: distribution.qgg - exShape.peakX
  });

  const angular = buildAngularDistribution(simulation);
  const angularShape = buildMainShapeDescriptors(angular.bins, angular.thetaMin, angular.binWidth);
  byId("test-angular-meta").textContent = `θ_pk = ${finiteText(angularShape.peakX, 1)}° · FWHM = ${finiteText(angularShape.fwhm, 1)}°`;
  byId("test-angular-shape").textContent = `θ_L = ${finiteText(angularShape.leftX, 1)}° · θ_R = ${finiteText(angularShape.rightX, 1)}° · Δθ = ${angular.binWidth}°`;
  renderAngularHistogram(byId("test-hist-angular"), angular, {
    referenceTheta: angularShape.peakX
  });
}

function updateReadouts() {
  if (!simulation) return;
  const { config } = simulation;
  const summary = summarizeTestSimulation(simulation);
  const percent = Math.round(simulation.processed / config.totalEvents * 100);
  byId("test-progress-fill").style.width = `${percent}%`;
  byId("test-progress-text").textContent = `${formatNumber(simulation.processed)} / ${formatNumber(config.totalEvents)}`;
  byId("test-progress-status").textContent = simulation.processed >= config.totalEvents
    ? `已完成 (${percent}%)`
    : ui.paused ? `已暂停 (${percent}%)` : `模拟中 (${percent}%)`;

  const hasInvalid = summary.rejectedCount > 0;
  byId("test-flow-rejected").textContent = hasInvalid
    ? `有效 ${formatNumber(summary.validCount)} · 无效 ${formatNumber(summary.rejectedCount)}`
    : "全部抽样均具有有效运动学解";

  const reasons = summary.rejectionReasons;
  byId("test-reject-b").textContent = formatNumber(reasons.negativeB);
  byId("test-reject-di").textContent = formatNumber(reasons.noRealB);
  byId("test-reject-df").textContent = formatNumber(reasons.nonpositiveDf);
  byId("test-reject-ti").textContent = formatNumber(reasons.negativeTi);
  byId("test-reject-ef").textContent = formatNumber(reasons.nonpositiveEf);
  byId("test-reject-nan").textContent = formatNumber(reasons.nonfinite);
}

function renderAll() {
  updateReadouts();
  renderCharts();
}

let comparisonRun = 0;
let lastComparison = null;

function invalidateComparison() {
  comparisonRun += 1;
  lastComparison = null;
  const button = byId("test-compare");
  button.disabled = false;
  button.textContent = "运行 d 分布对照";
  byId("test-compare-results").hidden = true;
  const status = byId("test-compare-status");
  status.classList.remove("is-pass", "is-fail");
  status.textContent = "当前参数已载入。点击运行，比较两种方法生成的 d 分布。";
}

function renderComparison(comparison) {
  lastComparison = comparison;
  const { check } = comparison;
  const status = byId("test-compare-status");
  status.classList.toggle("is-pass", comparison.pass);
  status.classList.toggle("is-fail", !comparison.pass);
  status.textContent = comparison.pass
    ? "通过：两种方法生成的 d 分布在当前样本量与分箱精度下未发现显著差异。"
    : "未通过：d 分布超过 5% KS 参考阈值。可增加样本量复核；若仍不通过，应检查抽样实现。";
  byId("test-compare-events").textContent = formatNumber(comparison.direct.config.totalEvents);
  byId("test-compare-efficiency").textContent = Number.isFinite(comparison.rejectionEfficiency)
    ? `${(comparison.rejectionEfficiency * 100).toFixed(2)}%（理论约 76.0%）`
    : "无需高斯抽样（σ = 0）";
  byId("test-compare-direct").textContent = `${finiteText(check.directStat.mean, 3)} ± ${finiteText(check.directStat.std, 3)} fm`;
  byId("test-compare-rejection").textContent = `${finiteText(check.rejectionStat.mean, 3)} ± ${finiteText(check.rejectionStat.std, 3)} fm`;
  byId("test-compare-ks").textContent = `${check.distance.toFixed(5)} / ${check.threshold.toFixed(5)}`;
  renderMethodComparisonHistogram(
    byId("test-compare-canvas"),
    comparison.direct.rawDBins,
    comparison.rejection.rawDBins,
    {
      min: comparison.direct.config.grid.dMin,
      max: comparison.direct.config.grid.dMax,
      xTicks: [comparison.direct.config.dMean]
    }
  );
  byId("test-compare-results").hidden = false;
}

async function runComparison() {
  const run = ++comparisonRun;
  const button = byId("test-compare");
  button.disabled = true;
  button.textContent = "正在对照计算…";
  const status = byId("test-compare-status");
  status.classList.remove("is-pass", "is-fail");
  status.textContent = "正在分别生成两批独立事件，并计算 d 分布的双样本 KS 距离…";
  byId("test-compare-results").hidden = true;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  if (run !== comparisonRun) return;
  try {
    const comparison = compareTestSamplingMethods(readConfig());
    if (run !== comparisonRun) return;
    renderComparison(comparison);
  } catch (error) {
    if (run !== comparisonRun) return;
    status.classList.add("is-fail");
    status.textContent = `检验未能完成：${error instanceof Error ? error.message : String(error)}`;
  } finally {
    if (run === comparisonRun) {
      button.disabled = false;
      button.textContent = "重新运行 d 分布对照";
    }
  }
}

function cancelLoop() {
  if (animationFrame !== null) cancelAnimationFrame(animationFrame);
  animationFrame = null;
}

function tick() {
  if (!simulation || ui.paused) {
    animationFrame = null;
    return;
  }
  const { done } = runTestSimulationStep(simulation, BATCH_SIZE);
  renderAll();
  if (done) {
    animationFrame = null;
    byId("test-pause").disabled = true;
    byId("test-pause").textContent = "已完成";
  } else {
    animationFrame = requestAnimationFrame(tick);
  }
}

function startSimulation() {
  cancelLoop();
  clearTimeout(restartTimer);
  invalidateComparison();
  ui.paused = false;
  ui.hoverBin = null;
  byId("test-hover").textContent = "移动光标查看格点计数";
  simulation = createTestSimulationState(readConfig());
  const { config } = simulation;
  curveD0 = computeTestAnalyticCurve(config, config.dMean);
  curveZero = computeTestAnalyticCurve(config, 0);
  const grazing = deriveGeometry(config.grazingB, config.dMean, config.reaction);
  grazingTheta = grazing.valid ? grazing.thetaLab : null;
  byId("test-legend-d0").textContent = `固定 d = ${config.dMean.toFixed(2)} fm`;
  byId("test-legend-grazing").textContent = grazingTheta === null ? "擦边参考 α 出射角" : `θ_α,g(d₀) = ${grazingTheta.toFixed(1)}°`;
  updateGrazingReadout(config);
  syncControls();
  byId("test-pause").disabled = false;
  byId("test-pause").textContent = "暂停";
  tick();
}

function scheduleRestart() {
  clearTimeout(restartTimer);
  restartTimer = setTimeout(startSimulation, 120);
}

function downloadText(content, filename) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadCsv() {
  if (simulation) downloadText(buildTestMonteCarloCsv(simulation), "qopt-03-7Li-209Bi.csv");
}

function downloadExcitationCsv() {
  if (!simulation) return;
  const suffix = `${ui.exBinWidth}MeV`;
  downloadText(buildExcitationCsv(simulation, ui.exBinWidth), `qopt-03-Po212-Ex-bin-${suffix}.csv`);
}

samplingButtons.forEach((button) => {
  button.addEventListener("click", () => {
    ui.samplingMode = button.dataset.testSampling;
    startSimulation();
  });
});
eventButtons.forEach((button) => {
  button.addEventListener("click", () => {
    ui.totalEvents = Number(button.dataset.testEvents);
    startSimulation();
  });
});
scaleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    ui.scaleMode = button.dataset.testScale;
    syncControls();
    drawHeatmap();
  });
});
Object.values(inputs).forEach((input) => {
  input.addEventListener("change", startSimulation);
  input.addEventListener("input", scheduleRestart);
});
byId("test-ex-binwidth").addEventListener("change", (event) => {
  ui.exBinWidth = normalizeExcitationBinWidth(event.target.value);
  renderCharts();
});
byId("test-run").addEventListener("click", startSimulation);
byId("test-pause").addEventListener("click", () => {
  if (!simulation || simulation.processed >= simulation.config.totalEvents) return;
  ui.paused = !ui.paused;
  byId("test-pause").textContent = ui.paused ? "继续" : "暂停";
  updateReadouts();
  if (ui.paused) cancelLoop(); else tick();
});
byId("test-toggle-curves").addEventListener("click", () => {
  ui.showCurves = !ui.showCurves;
  syncControls();
  drawHeatmap();
});
byId("test-theme").addEventListener("click", () => {
  const dark = document.body.classList.toggle("is-dark");
  byId("test-theme").textContent = dark ? "浅色纸面" : "深色模式";
  byId("test-theme").setAttribute("aria-pressed", String(dark));
  renderCharts();
  if (lastComparison) renderComparison(lastComparison);
});
byId("test-use-grazing").addEventListener("click", () => {
  inputs.diCenter.value = normalizeTestConfig(readConfig()).grazingRadius.toFixed(2);
  startSimulation();
});
byId("test-reset").addEventListener("click", () => {
  inputs.labEnergy.value = String(DEFAULT_TEST_CONFIG.labEnergy);
  inputs.grazingR0.value = String(DEFAULT_TEST_CONFIG.grazingR0);
  inputs.bSigma.value = String(DEFAULT_TEST_CONFIG.bSigma);
  inputs.diSigma.value = String(DEFAULT_TEST_CONFIG.diSigma);
  inputs.dMean.value = String(DEFAULT_TEST_CONFIG.dMean);
  inputs.dSigma.value = String(DEFAULT_TEST_CONFIG.dSigma);
  inputs.seed.value = String(DEFAULT_TEST_CONFIG.seed);
  ui.samplingMode = DEFAULT_TEST_CONFIG.samplingMode;
  ui.totalEvents = DEFAULT_TEST_CONFIG.totalEvents;
  ui.exBinWidth = DEFAULT_EX_BIN_WIDTH;
  inputs.diCenter.value = normalizeTestConfig(readConfig()).grazingRadius.toFixed(2);
  startSimulation();
});
byId("test-export-png").addEventListener("click", () => {
  if (simulation) exportCanvasPng(heatmapCanvas, "qopt-03-theta-energy.png");
});
byId("test-export-csv").addEventListener("click", downloadCsv);
byId("test-export-ex-png").addEventListener("click", () => {
  if (simulation) exportCanvasPng(byId("test-hist-ex"), `qopt-03-Po212-Ex-bin-${ui.exBinWidth}MeV.png`);
});
byId("test-export-ex-csv").addEventListener("click", downloadExcitationCsv);
byId("test-compare").addEventListener("click", runComparison);

heatmapCanvas.addEventListener("mousemove", (event) => {
  if (!simulation || !lastPlotMetrics) return;
  const { plotRect, grid } = lastPlotMetrics;
  const rect = heatmapCanvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (x < plotRect.x || x > plotRect.x + plotRect.w || y < plotRect.y || y > plotRect.y + plotRect.h) {
    ui.hoverBin = null;
    byId("test-hover").textContent = "移动光标查看格点计数";
    drawHeatmap();
    return;
  }
  const thetaIndex = Math.min(grid.nThetaBins - 1, Math.max(0, Math.floor((x - plotRect.x) / plotRect.w * grid.nThetaBins)));
  const energyIndex = Math.min(grid.nEnergyBins - 1, Math.max(0, Math.floor((plotRect.y + plotRect.h - y) / plotRect.h * grid.nEnergyBins)));
  const count = simulation.h2d[energyIndex * grid.nThetaBins + thetaIndex];
  const theta = grid.thetaMin + (thetaIndex + 0.5) * grid.thetaStep;
  const energy = grid.energyMin + (energyIndex + 0.5) * grid.energyStep;
  ui.hoverBin = { thIdx: thetaIndex, eIdx: energyIndex };
  byId("test-hover").textContent = `θ = ${theta.toFixed(1)}° · Eα = ${energy.toFixed(1)} MeV · 计数 ${formatNumber(count)}`;
  drawHeatmap();
});
heatmapCanvas.addEventListener("mouseleave", () => {
  ui.hoverBin = null;
  byId("test-hover").textContent = "移动光标查看格点计数";
  drawHeatmap();
});
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    renderCharts();
    if (lastComparison) renderComparison(lastComparison);
  }, 120);
});

startSimulation();
