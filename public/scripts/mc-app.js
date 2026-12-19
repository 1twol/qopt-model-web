import { bindHeatmap, createSimulationLoop } from "./simulation-ui.js?v=63db71e-3";
import { REACTION_CHANNELS, getReactionChannel } from "./physics.js?v=63db71e-3";
import {
  DEFAULT_MC_CONFIG,
  buildMonteCarloCsv,
  computeAnalyticCurve,
  computeGrazingTheta,
  createSimulationState,
  runSimulationStep,
  summarizeSimulation
} from "./mc-engine.js?v=63db71e-3";
import { exportCanvasPng, renderHeatmapCanvas, renderHistogramCanvas } from "./mc-charts.js?v=63db71e-3";

const channelSelect = document.querySelector("#mc-channel");
const channelMeta = document.querySelector("#mc-channel-meta");
const labEnergyInput = document.querySelector("#mc-elab");
const resetEnergyButton = document.querySelector("#mc-reset-elab");
const bMaxInput = document.querySelector("#mc-bmax");
const ptrParamsBlock = document.querySelector("#mc-ptr-params");
const ptrGaussianFields = document.querySelector("#mc-ptr-gaussian-fields");
const ptrSemiFields = document.querySelector("#mc-ptr-semi-fields");
const grazingReadout = document.querySelector("#mc-grazing-readout");
const grazingR0Input = document.querySelector("#mc-r0");
const grazingSigmaInput = document.querySelector("#mc-gsigma");
const absDiffusenessInput = document.querySelector("#mc-aabs");
const tunnelKappaInput = document.querySelector("#mc-kappa");
const dMeanInput = document.querySelector("#mc-dmean");
const dSigmaInput = document.querySelector("#mc-dsigma");
const dMinInput = document.querySelector("#mc-dmin");
const dMaxInput = document.querySelector("#mc-dmax");
const seedInput = document.querySelector("#mc-seed");
const gaussianFields = document.querySelector("#mc-d-gaussian-fields");
const uniformFields = document.querySelector("#mc-d-uniform-fields");

const bSamplingButtons = document.querySelectorAll("[data-b-sampling]");
const pTrModeButtons = document.querySelectorAll("[data-ptr-mode]");
const dSamplingButtons = document.querySelectorAll("[data-d-sampling]");
const eventButtons = document.querySelectorAll("[data-events]");
const scaleButtons = document.querySelectorAll("[data-scale-mode]");
const allUniformButton = document.querySelector("#mc-all-uniform");
const runButton = document.querySelector("#mc-run");
const pauseButton = document.querySelector("#mc-pause");
const toggleCurvesButton = document.querySelector("#mc-toggle-curves");
const exportPngButton = document.querySelector("#mc-export-png");
const exportCsvButton = document.querySelector("#mc-export-csv");

const stageHeading = document.querySelector("#mc-stage-heading");
const legendD0 = document.querySelector("#mc-legend-d0");
const legendGrazing = document.querySelector("#mc-legend-grazing");
const hoverReadout = document.querySelector("#mc-hover-readout");
const progressStatus = document.querySelector("#mc-progress-status");
const progressText = document.querySelector("#mc-progress-text");
const progressFill = document.querySelector("#mc-progress-fill");

const statEvents = document.querySelector("#mc-stat-events");
const statEventsSub = document.querySelector("#mc-stat-events-sub");
const statB = document.querySelector("#mc-stat-b");
const statBSub = document.querySelector("#mc-stat-b-sub");
const statKin = document.querySelector("#mc-stat-kin");
const statKinSub = document.querySelector("#mc-stat-kin-sub");
const statQopt = document.querySelector("#mc-stat-qopt");
const statQoptSub = document.querySelector("#mc-stat-qopt-sub");

const metaTheta = document.querySelector("#mc-meta-theta");
const metaEnergy = document.querySelector("#mc-meta-energy");
const metaQopt = document.querySelector("#mc-meta-qopt");
const metaB = document.querySelector("#mc-meta-b");
const metaD = document.querySelector("#mc-meta-d");
const histBTitle = document.querySelector("#mc-hist-b-title");

const flowChannel = document.querySelector("#mc-flow-channel");
const flowSampling = document.querySelector("#mc-flow-sampling");
const flowWeight = document.querySelector("#mc-flow-weight");
const flowRejected = document.querySelector("#mc-flow-rejected");

const heatmapCanvas = document.querySelector("#mc-heatmap");
const histThetaCanvas = document.querySelector("#mc-hist-theta");
const histEnergyCanvas = document.querySelector("#mc-hist-energy");
const histQoptCanvas = document.querySelector("#mc-hist-qopt");
const histBCanvas = document.querySelector("#mc-hist-b");
const histDCanvas = document.querySelector("#mc-hist-d");


const uiState = {
  channelId: DEFAULT_MC_CONFIG.channelId,
  labEnergy: DEFAULT_MC_CONFIG.labEnergy,
  bSampling: DEFAULT_MC_CONFIG.bSampling,
  pTrMode: DEFAULT_MC_CONFIG.pTrMode,
  dSampling: DEFAULT_MC_CONFIG.dSampling,
  totalEvents: DEFAULT_MC_CONFIG.totalEvents,
  scaleMode: "log",
  showCurves: true,
  paused: false,
};

let simState = null;
let curveD0 = [];
let curveZero = [];
let grazingTheta = null;
let grazingBg = null;
let lastPlotMetrics = null;
let debounceTimer = null;

function formatNumber(n) {
  return Number(n).toLocaleString("en-US");
}

function populateChannelSelect() {
  const groups = [
    { label: "⁷Li 束流 · α + t", filter: (ch) => ch.projectile === "⁷Li" },
    { label: "⁶Li 束流 · α + d 与 t + ³He", filter: (ch) => ch.projectile === "⁶Li" }
  ];
  groups.forEach((groupSpec) => {
    const group = document.createElement("optgroup");
    group.label = groupSpec.label;
    REACTION_CHANNELS.filter(groupSpec.filter).forEach((ch) => {
      const option = document.createElement("option");
      option.value = ch.id;
      option.textContent = ch.label;
      group.appendChild(option);
    });
    channelSelect.appendChild(group);
  });
  channelSelect.value = uiState.channelId;
}

function renderChannelMetadata(channel, labEnergy) {
  const ki = channel.coulombConstant * channel.projectileCharge * channel.targetCharge;
  const kf = channel.coulombConstant * channel.ejectileCharge * channel.residueCharge;
  const pills = [
    `团簇 ${channel.clusterForm}`,
    `转移 ${channel.captured}`,
    `出射 ${channel.ejectile}(A=${channel.ejectileMass},Z=${channel.ejectileCharge})`,
    `剩余 ${channel.residue}(A=${channel.residueMass},Z=${channel.residueCharge})`,
    `K_f/K_i = ${(kf / ki).toFixed(3)}`
  ];
  channelMeta.replaceChildren(
    ...pills.map((text) => {
      const pill = document.createElement("span");
      pill.className = "mc-meta-pill";
      pill.textContent = text;
      return pill;
    })
  );
  stageHeading.textContent = `${channel.label} · ${labEnergy.toFixed(2)} MeV`;
  flowChannel.textContent = `当前：${channel.label}`;
}

function readFormConfig() {
  return {
    channelId: uiState.channelId,
    labEnergy: Number(labEnergyInput.value),
    totalEvents: uiState.totalEvents,
    seed: Number(seedInput.value),
    bSampling: uiState.bSampling,
    bMax: Number(bMaxInput.value),
    pTrMode: uiState.pTrMode,
    grazingR0: Number(grazingR0Input.value),
    grazingSigmaD: Number(grazingSigmaInput.value),
    absDiffuseness: Number(absDiffusenessInput.value),
    tunnelKappa: Number(tunnelKappaInput.value),
    dSampling: uiState.dSampling,
    dMean: Number(dMeanInput.value),
    dSigma: Number(dSigmaInput.value),
    dMin: Number(dMinInput.value),
    dMax: Number(dMaxInput.value)
  };
}

function syncControlsUi() {
  bSamplingButtons.forEach((btn) => {
    const selected = btn.dataset.bSampling === uiState.bSampling;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
  pTrModeButtons.forEach((btn) => {
    const selected = btn.dataset.ptrMode === uiState.pTrMode;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
  dSamplingButtons.forEach((btn) => {
    const selected = btn.dataset.dSampling === uiState.dSampling;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
  eventButtons.forEach((btn) => {
    const selected = Number(btn.dataset.events) === uiState.totalEvents;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
  scaleButtons.forEach((btn) => {
    const selected = btn.dataset.scaleMode === uiState.scaleMode;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-pressed", String(selected));
  });
  toggleCurvesButton.classList.toggle("is-selected", uiState.showCurves);
  toggleCurvesButton.setAttribute("aria-pressed", String(uiState.showCurves));

  gaussianFields.classList.toggle("mc-hidden", uiState.dSampling !== "gaussian");
  uniformFields.classList.toggle("mc-hidden", uiState.dSampling !== "uniform");
  ptrParamsBlock.classList.toggle("mc-hidden", uiState.pTrMode === "none");
  ptrGaussianFields.classList.toggle("mc-hidden", uiState.pTrMode !== "gaussian");
  ptrSemiFields.classList.toggle("mc-hidden", uiState.pTrMode !== "semiclassical");

  const bDesc = uiState.bSampling === "geometric" ? "b: 面积抽样 2π|b|" : "b: 均匀 [0, b_max]";
  const dDesc = uiState.dSampling === "gaussian" ? "d: 高斯" : "d: 均匀区间";
  flowSampling.textContent = `${bDesc} · ${dDesc}`;
  if (uiState.pTrMode === "gaussian") {
    flowWeight.textContent = "权重 w = exp[-(D_i - R_g)²/(2σ_D²)]";
  } else if (uiState.pTrMode === "semiclassical") {
    flowWeight.textContent = "权重 w = P_surv(D_i)·exp[-2κ(D_i - R_g)+]";
  } else {
    flowWeight.textContent = "每个事件权重为 1";
  }
}

function drawMainHeatmap() {
  if (!simState) return;
  lastPlotMetrics = renderHeatmapCanvas(heatmapCanvas, simState, {
    scaleMode: uiState.scaleMode,
    showCurves: uiState.showCurves,
    grazingTheta,
    curveD0,
    curveZero,
  });
  probe.update();
}

function renderAllCharts() {
  if (!simState) return;
  const { config } = simState;
  const { grid } = config;
  const summary = summarizeSimulation(simState);
  const styles = getComputedStyle(document.body);
  const accent = styles.getPropertyValue("--accent").trim() || "#b45309";
  const cyan = styles.getPropertyValue("--cyan").trim() || "#0369a1";

  drawMainHeatmap();

  renderHistogramCanvas(histThetaCanvas, simState.thetaBins, {
    min: grid.thetaMin,
    max: grid.thetaMax,
    color: cyan,
    xLabel: `实验室出射角 θ (°) · ${config.channel.ejectile}`,
    referenceValue: summary.thetaLab.mean,
    referenceLabel: Number.isFinite(summary.thetaLab.mean) ? `⟨θ⟩ ${summary.thetaLab.mean.toFixed(1)}°` : ""
  });

  renderHistogramCanvas(histEnergyCanvas, simState.energyBins, {
    min: grid.energyMin,
    max: grid.energyMax,
    color: accent,
    xLabel: `出射动能 E_${config.channel.ejectile} (MeV)`,
    referenceValue: summary.ejectileEnergy.mean,
    referenceLabel: Number.isFinite(summary.ejectileEnergy.mean) ? `⟨E⟩ ${summary.ejectileEnergy.mean.toFixed(1)}` : ""
  });

  renderHistogramCanvas(histQoptCanvas, simState.qBins, {
    min: grid.qMin,
    max: grid.qMax,
    color: cyan,
    xLabel: "最佳反应能 Qₒₚₜ (MeV)",
    referenceValue: 0,
    referenceLabel: "Qₒₚₜ = 0"
  });

  const expectedBRatio = config.bSampling === "geometric" ? 2 / 3 : 0.5;
  if (config.pTrMode === "none") {
    histBTitle.textContent = "碰撞参数 b 的分布";
    renderHistogramCanvas(histBCanvas, simState.bBins, {
      min: grid.bMin,
      max: grid.bMax,
      color: accent,
      xLabel: "抽样碰撞参数 b (fm)",
      referenceValue: config.bMax * expectedBRatio,
      referenceLabel: `理论 ⟨b⟩ ${(config.bMax * expectedBRatio).toFixed(1)}`
    });
  } else {
    histBTitle.textContent = "有效碰撞参数分布 b (实线含 P_tr · 虚线原采样)";
    renderHistogramCanvas(histBCanvas, simState.bBins, {
      min: grid.bMin,
      max: grid.bMax,
      color: accent,
      xLabel: "有效碰撞参数 b (fm)",
      referenceValue: grazingBg,
      referenceLabel: grazingBg !== null ? `b_g ${grazingBg.toFixed(2)}` : "",
      overlayBins: simState.rawBBins
    });
  }

  const dRef = config.dSampling === "gaussian" ? config.dMean : 0.5 * (config.dMin + config.dMax);
  renderHistogramCanvas(histDCanvas, simState.dBins, {
    min: grid.dHistMin,
    max: grid.dHistMax,
    color: cyan,
    xLabel: "抽样反冲距离 d (fm)",
    referenceValue: dRef,
    referenceLabel: `中心 ${dRef.toFixed(2)}`
  });
}

function updateReadouts() {
  if (!simState) return;
  const { config } = simState;
  const summary = summarizeSimulation(simState);
  const pct = config.totalEvents > 0 ? Math.round((simState.processed / config.totalEvents) * 100) : 100;

  progressFill.style.width = `${pct}%`;
  progressText.textContent = `${formatNumber(simState.processed)} / ${formatNumber(config.totalEvents)}`;
  if (simState.processed >= config.totalEvents) {
    progressStatus.textContent = `已完成 (${pct}%)`;
  } else if (uiState.paused) {
    progressStatus.textContent = `已暂停 (${pct}%)`;
  } else {
    progressStatus.textContent = `模拟中 (${pct}%)`;
  }

  statEvents.textContent = `${formatNumber(summary.validCount)} / ${formatNumber(summary.rejectedCount)}`;
  statEventsSub.textContent = `有效率 ${(summary.validFraction * 100).toFixed(2)}%`;
  flowRejected.textContent = `当前剔除：${formatNumber(summary.rejectedCount)}`;

  if (config.pTrMode === "none") {
    statB.textContent = Number.isFinite(summary.b.mean)
      ? `${summary.b.mean.toFixed(2)} fm`
      : "--";
    statBSub.textContent = config.bSampling === "geometric"
      ? "面积抽样期望为上限的 2/3"
      : "均匀抽样期望为上限的 1/2";
  } else {
    statB.textContent = Number.isFinite(summary.b.mean)
      ? `加权 ${summary.b.mean.toFixed(2)} fm`
      : "--";
    statBSub.textContent = `有效权重比 Σw/N = ${(summary.meanWeight * 100).toFixed(2)}%${grazingBg !== null ? ` · b_g = ${grazingBg.toFixed(2)} fm` : ""}`;
  }

  statKin.textContent = Number.isFinite(summary.thetaLab.mean)
    ? `${summary.thetaLab.mean.toFixed(1)}° / ${summary.ejectileEnergy.mean.toFixed(2)} MeV`
    : "--";
  statKinSub.textContent = `σ_θ=${Number.isFinite(summary.thetaLab.std) ? summary.thetaLab.std.toFixed(1) : "--"}° · σ_E=${Number.isFinite(summary.ejectileEnergy.std) ? summary.ejectileEnergy.std.toFixed(2) : "--"} MeV`;

  statQopt.textContent = Number.isFinite(summary.qOpt.mean) ? `${summary.qOpt.mean.toFixed(2)} MeV` : "--";
  statQoptSub.textContent = `σ_Q = ${Number.isFinite(summary.qOpt.std) ? summary.qOpt.std.toFixed(2) : "--"} MeV`;

  metaTheta.textContent = Number.isFinite(summary.thetaLab.mean) ? `⟨θ⟩ = ${summary.thetaLab.mean.toFixed(1)}°` : "--";
  metaEnergy.textContent = Number.isFinite(summary.ejectileEnergy.mean) ? `⟨E⟩ = ${summary.ejectileEnergy.mean.toFixed(2)} MeV` : "--";
  metaQopt.textContent = Number.isFinite(summary.qOpt.mean) ? `⟨Q⟩ = ${summary.qOpt.mean.toFixed(2)} MeV` : "--";
  metaB.textContent = Number.isFinite(summary.b.mean) ? `⟨b⟩ = ${summary.b.mean.toFixed(2)} fm` : "--";
  metaD.textContent = Number.isFinite(summary.d.mean) ? `⟨d⟩ = ${summary.d.mean.toFixed(2)} ± ${summary.d.std.toFixed(2)} fm` : "--";
}

const probe = bindHeatmap(heatmapCanvas, hoverReadout, () => lastPlotMetrics, () => simState);
const loop = createSimulationLoop(
  size => runSimulationStep(simState, size),
  () => {
    updateReadouts();
    renderAllCharts();
  },
  pauseButton
);

function startSimulation() {
  loop.cancel();
  clearTimeout(debounceTimer);
  uiState.paused = false;
  probe.reset();

  const rawConfig = readFormConfig();
  simState = createSimulationState(rawConfig);
  const { config } = simState;
  const refD = config.dSampling === "gaussian" ? config.dMean : 0.5 * (config.dMin + config.dMax);
  legendD0.textContent = `固定 d = ${refD.toFixed(2)} fm 参考线`;
  curveD0 = computeAnalyticCurve(config, refD);
  curveZero = computeAnalyticCurve(config, 0);
  const grazing = computeGrazingTheta(config, 0, config.grazingR0);
  grazingTheta = grazing ? grazing.thetaLab : null;
  grazingBg = grazing ? grazing.bg : null;
  legendGrazing.textContent = grazingTheta !== null
    ? `擦边角 = ${grazingTheta.toFixed(1)}°`
    : "无实数擦边角";
  const grazingPills = [
    `R_g = ${config.grazingRadius.toFixed(2)} fm`,
    grazingBg !== null ? `b_g = ${grazingBg.toFixed(2)} fm` : "b_g 无实根 (D_min ≥ R_g)",
    `推荐 κ = ${config.channel.clusterKappa.toFixed(2)} fm⁻¹`
  ];
  grazingReadout.replaceChildren(
    ...grazingPills.map((text) => {
      const pill = document.createElement("span");
      pill.className = "mc-meta-pill";
      pill.textContent = text;
      return pill;
    })
  );

  renderChannelMetadata(config.channel, config.labEnergy);
  syncControlsUi();

  pauseButton.disabled = false;
  pauseButton.textContent = "暂停";
  loop.start();
}

function scheduleRestart() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(startSimulation, 140);
}

populateChannelSelect();

channelSelect.addEventListener("change", () => {
  uiState.channelId = channelSelect.value;
  const channel = getReactionChannel(uiState.channelId);
  uiState.labEnergy = channel.defaultLabEnergy;
  labEnergyInput.value = String(channel.defaultLabEnergy);
  tunnelKappaInput.value = channel.clusterKappa.toFixed(2);
  startSimulation();
});

resetEnergyButton.addEventListener("click", () => {
  const channel = getReactionChannel(uiState.channelId);
  labEnergyInput.value = String(channel.defaultLabEnergy);
  startSimulation();
});

bSamplingButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    uiState.bSampling = btn.dataset.bSampling;
    startSimulation();
  });
});

pTrModeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    uiState.pTrMode = btn.dataset.ptrMode;
    startSimulation();
  });
});

dSamplingButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    uiState.dSampling = btn.dataset.dSampling;
    startSimulation();
  });
});

eventButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    uiState.totalEvents = Number(btn.dataset.events);
    startSimulation();
  });
});

allUniformButton.addEventListener("click", () => {
  uiState.bSampling = "uniform";
  uiState.dSampling = "uniform";
  uiState.pTrMode = "none";
  startSimulation();
});

[labEnergyInput, bMaxInput, grazingR0Input, grazingSigmaInput, absDiffusenessInput, tunnelKappaInput, dMeanInput, dSigmaInput, dMinInput, dMaxInput, seedInput].forEach((input) => {
  input.addEventListener("change", startSimulation);
  input.addEventListener("input", scheduleRestart);
});

runButton.addEventListener("click", startSimulation);

pauseButton.addEventListener("click", () => {
  if (!simState || simState.processed >= simState.config.totalEvents) return;
  uiState.paused = !uiState.paused;
  pauseButton.textContent = uiState.paused ? "继续" : "暂停";
  updateReadouts();
  if (!uiState.paused) {
    loop.start();
  } else {
    loop.cancel();
    renderAllCharts();
  }
});

scaleButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    uiState.scaleMode = btn.dataset.scaleMode;
    syncControlsUi();
    renderAllCharts();
  });
});

toggleCurvesButton.addEventListener("click", () => {
  uiState.showCurves = !uiState.showCurves;
  syncControlsUi();
  renderAllCharts();
});

document.addEventListener("themechange", () => {
  renderAllCharts();
});


exportPngButton.addEventListener("click", () => {
  if (!simState) return;
  exportCanvasPng(heatmapCanvas, `qopt-mc-${simState.config.channelId}.png`);
});

exportCsvButton.addEventListener("click", () => {
  if (!simState) return;
  const csv = buildMonteCarloCsv(simState);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `qopt-mc-${simState.config.channelId}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(renderAllCharts, 100);
});

startSimulation();
