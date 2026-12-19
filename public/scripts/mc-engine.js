import { deriveGeometry, getReactionChannel } from "./physics.js?v=63db71e-3";

export const DEFAULT_MC_CONFIG = Object.freeze({
  channelId: "7Li_209Bi_t_alpha",
  labEnergy: 40.02,
  totalEvents: 250000,
  seed: 20261126,
  bSampling: "geometric",
  bMax: 25,
  pTrMode: "none",
  grazingR0: 1.5,
  grazingSigmaD: 1.2,
  absDiffuseness: 0.55,
  dSampling: "gaussian",
  dMean: 1.0,
  dSigma: 2.2,
  dMin: -3.0,
  dMax: 3.0
});

/**
 * Deterministic 32-bit PRNG (Mulberry32) for reproducible Monte Carlo runs.
 */
export function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Box-Muller standard normal sampler backed by an arbitrary [0, 1) PRNG.
 */
export function createGaussianSampler(rng) {
  let spare = null;
  return function nextGaussian(mean = 0, sigma = 1) {
    if (sigma <= 0) {
      return mean;
    }
    if (spare !== null) {
      const z = spare;
      spare = null;
      return mean + sigma * z;
    }
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const r = Math.sqrt(-2 * Math.log(u1));
    const theta = 2 * Math.PI * u2;
    spare = r * Math.sin(theta);
    return mean + sigma * r * Math.cos(theta);
  };
}

/**
 * Normalize simulation config and derive consistent reaction + histogram bounds.
 */
export function normalizeSimulationConfig(rawConfig = {}) {
  const channel = getReactionChannel(rawConfig.channelId ?? DEFAULT_MC_CONFIG.channelId);
  const rawLabEnergy = Number(rawConfig.labEnergy);
  const labEnergy = Number.isFinite(rawLabEnergy) && rawLabEnergy > 0
    ? rawLabEnergy
    : channel.defaultLabEnergy;
  const totalEvents = Math.max(100, Math.min(1000000, Math.round(Number(rawConfig.totalEvents) || DEFAULT_MC_CONFIG.totalEvents)));
  const seed = (Number(rawConfig.seed) >>> 0) || DEFAULT_MC_CONFIG.seed;
  const bSampling = rawConfig.bSampling === "uniform" ? "uniform" : "geometric";
  const bMax = Math.max(2, Math.min(80, Number(rawConfig.bMax) || DEFAULT_MC_CONFIG.bMax));
  const pTrMode = rawConfig.pTrMode === "gaussian" || rawConfig.pTrMode === "semiclassical"
    ? rawConfig.pTrMode
    : "none";
  const rawR0 = Number(rawConfig.grazingR0);
  const grazingR0 = Math.max(1.0, Math.min(2.2, Number.isFinite(rawR0) && rawR0 > 0 ? rawR0 : DEFAULT_MC_CONFIG.grazingR0));
  const grazingRadius = grazingR0 * (Math.cbrt(channel.projectileMass) + Math.cbrt(channel.targetMass));
  const rawGSigma = Number(rawConfig.grazingSigmaD);
  const grazingSigmaD = Math.max(0.1, Math.min(5.0, Number.isFinite(rawGSigma) && rawGSigma > 0 ? rawGSigma : DEFAULT_MC_CONFIG.grazingSigmaD));
  const rawAAbs = Number(rawConfig.absDiffuseness);
  const absDiffuseness = Math.max(0.1, Math.min(2.5, Number.isFinite(rawAAbs) && rawAAbs > 0 ? rawAAbs : DEFAULT_MC_CONFIG.absDiffuseness));
  const rawKappa = Number(rawConfig.tunnelKappa);
  const tunnelKappa = Number.isFinite(rawKappa) && rawKappa > 0 ? Math.min(3.0, rawKappa) : channel.clusterKappa;
  const dSampling = rawConfig.dSampling === "uniform" ? "uniform" : "gaussian";
  const dMean = Number.isFinite(Number(rawConfig.dMean)) ? Number(rawConfig.dMean) : DEFAULT_MC_CONFIG.dMean;
  const dSigma = Math.max(0, Math.min(10, Number.isFinite(Number(rawConfig.dSigma)) ? Number(rawConfig.dSigma) : DEFAULT_MC_CONFIG.dSigma));
  const rawDMin = Number.isFinite(Number(rawConfig.dMin)) ? Number(rawConfig.dMin) : DEFAULT_MC_CONFIG.dMin;
  const rawDMax = Number.isFinite(Number(rawConfig.dMax)) ? Number(rawConfig.dMax) : DEFAULT_MC_CONFIG.dMax;
  const dMin = Math.min(rawDMin, rawDMax);
  const dMax = Math.max(rawDMin, rawDMax);

  const thetaMin = 0;
  const thetaMax = 180;
  const nThetaBins = 90;
  const thetaStep = (thetaMax - thetaMin) / nThetaBins;

  const energyMin = 0;
  const energyMax = Math.max(60, Math.ceil((labEnergy * 1.4) / 10) * 10);
  const energyStep = energyMax > 85 ? 2 : 1;
  const nEnergyBins = Math.round((energyMax - energyMin) / energyStep);

  const qMin = -32;
  const qMax = 16;
  const nQBins = 96;
  const qStep = (qMax - qMin) / nQBins;

  const nBBins = 50;
  const bStep = bMax / nBBins;

  const dHistSpan = dSampling === "gaussian"
    ? Math.max(4, 3.6 * Math.max(dSigma, 0.5))
    : Math.max(4, (dMax - dMin) * 0.65);
  const dCenter = dSampling === "gaussian" ? dMean : 0.5 * (dMin + dMax);
  const dHistMin = Math.floor((dCenter - dHistSpan) * 2) / 2;
  const dHistMax = Math.ceil((dCenter + dHistSpan) * 2) / 2;
  const nDBins = 60;
  const dHistStep = (dHistMax - dHistMin) / nDBins;

  const reaction = Object.freeze({
    ...channel,
    labEnergy
  });

  return {
    channel,
    reaction,
    channelId: channel.id,
    labEnergy,
    totalEvents,
    seed,
    bSampling,
    bMax,
    pTrMode,
    grazingR0,
    grazingRadius,
    grazingSigmaD,
    absDiffuseness,
    tunnelKappa,
    dSampling,
    dMean,
    dSigma,
    dMin,
    dMax,
    grid: {
      thetaMin,
      thetaMax,
      nThetaBins,
      thetaStep,
      energyMin,
      energyMax,
      energyStep,
      nEnergyBins,
      qMin,
      qMax,
      qStep,
      nQBins,
      bMin: 0,
      bMax,
      bStep,
      nBBins,
      dHistMin,
      dHistMax,
      dHistStep,
      nDBins
    }
  };
}

function sampleB(rng, bSampling, bMax) {
  const u = rng();
  return bSampling === "geometric" ? bMax * Math.sqrt(u) : bMax * u;
}

function sampleD(gaussianSampler, rng, config) {
  if (config.dSampling === "uniform") {
    return config.dMin + (config.dMax - config.dMin) * rng();
  }
  return gaussianSampler(config.dMean, config.dSigma);
}

function createRunningStat() {
  return { count: 0, weightSum: 0, sum: 0, sumSq: 0, min: Infinity, max: -Infinity };
}

function pushRunningStat(stat, value, weight = 1) {
  if (!(weight > 0)) {
    return;
  }
  stat.count += 1;
  stat.weightSum += weight;
  stat.sum += weight * value;
  stat.sumSq += weight * value * value;
  if (value < stat.min) stat.min = value;
  if (value > stat.max) stat.max = value;
}

function finalizeStat(stat) {
  if (stat.weightSum <= 0) {
    return { count: 0, weightSum: 0, mean: NaN, std: NaN, min: NaN, max: NaN };
  }
  const mean = stat.sum / stat.weightSum;
  const variance = Math.max(0, stat.sumSq / stat.weightSum - mean * mean);
  return {
    count: stat.count,
    weightSum: stat.weightSum,
    mean,
    std: Math.sqrt(variance),
    min: stat.min,
    max: stat.max
  };
}

function incrementBin(array, value, min, step, nBins, weight = 1) {
  const idx = Math.floor((value - min) / step);
  if (idx >= 0 && idx < nBins) {
    array[idx] += weight;
    return idx;
  }
  return -1;
}

/**
 * Evaluate transfer probability weight P_tr(D_i) at closest approach distance D_i (fm).
 * Separated from geometric 2pi|b| sampling so pure baseline (w = 1) and grazing weights stay comparable.
 */
export function evaluateTransferProbability(di, configOrRaw) {
  const config = typeof configOrRaw?.grazingRadius === "number"
    ? configOrRaw
    : normalizeSimulationConfig(configOrRaw);
  if (config.pTrMode === "none") {
    return 1;
  }
  if (!(di > 0)) {
    return 0;
  }
  if (config.pTrMode === "gaussian") {
    const delta = (di - config.grazingRadius) / config.grazingSigmaD;
    return Math.exp(-0.5 * delta * delta);
  }
  const survival = 1 / (1 + Math.exp((config.grazingRadius - di) / config.absDiffuseness));
  const tunneling = di > config.grazingRadius
    ? Math.exp(-2 * config.tunnelKappa * (di - config.grazingRadius))
    : 1;
  return survival * tunneling;
}

/**
 * Allocate simulation histograms, PRNG state, and summary accumulators.
 */
export function createSimulationState(rawConfig = {}) {
  const config = normalizeSimulationConfig(rawConfig);
  const rng = mulberry32(config.seed);
  const gaussianSampler = createGaussianSampler(rng);
  const { grid } = config;

  return {
    config,
    rng,
    gaussianSampler,
    processed: 0,
    validCount: 0,
    rejectedCount: 0,
    weightSum: 0,
    h2d: new Float64Array(grid.nThetaBins * grid.nEnergyBins),
    h2dMax: 0,
    thetaBins: new Float64Array(grid.nThetaBins),
    energyBins: new Float64Array(grid.nEnergyBins),
    qBins: new Float64Array(grid.nQBins),
    bBins: new Float64Array(grid.nBBins),
    rawBBins: new Float64Array(grid.nBBins),
    dBins: new Float64Array(grid.nDBins),
    stats: {
      rawB: createRunningStat(),
      b: createRunningStat(),
      d: createRunningStat(),
      thetaLab: createRunningStat(),
      ejectileEnergy: createRunningStat(),
      qOpt: createRunningStat(),
      di: createRunningStat(),
      df: createRunningStat()
    },
    startedAt: Date.now(),
    finishedAt: null
  };
}

/**
 * Execute up to batchSize Monte Carlo events with optional P_tr(D_i) transfer probability weighting.
 * Only mathematical domain violations (Df <= 0, Ti < 0, Ef <= 0, NaN) are excluded.
 */
export function runSimulationStep(state, batchSize = 5000) {
  const { config, rng, gaussianSampler } = state;
  const { grid, reaction, totalEvents } = config;
  const target = Math.min(totalEvents, state.processed + batchSize);

  while (state.processed < target) {
    state.processed += 1;
    const b = sampleB(rng, config.bSampling, config.bMax);
    const d = sampleD(gaussianSampler, rng, config);

    incrementBin(state.rawBBins, b, grid.bMin, grid.bStep, grid.nBBins, 1);
    pushRunningStat(state.stats.rawB, b, 1);

    const event = deriveGeometry(b, d, reaction);
    if (!event.valid) {
      state.rejectedCount += 1;
      continue;
    }

    state.validCount += 1;
    const weight = evaluateTransferProbability(event.di, config);
    state.weightSum += weight;

    incrementBin(state.bBins, b, grid.bMin, grid.bStep, grid.nBBins, weight);
    incrementBin(state.dBins, d, grid.dHistMin, grid.dHistStep, grid.nDBins, weight);
    pushRunningStat(state.stats.b, b, weight);
    pushRunningStat(state.stats.d, d, weight);
    pushRunningStat(state.stats.thetaLab, event.thetaLab, weight);
    pushRunningStat(state.stats.ejectileEnergy, event.ejectileEnergy, weight);
    pushRunningStat(state.stats.qOpt, event.qOpt, weight);
    pushRunningStat(state.stats.di, event.di, weight);
    pushRunningStat(state.stats.df, event.df, weight);

    const thIdx = incrementBin(state.thetaBins, event.thetaLab, grid.thetaMin, grid.thetaStep, grid.nThetaBins, weight);
    const eIdx = incrementBin(state.energyBins, event.ejectileEnergy, grid.energyMin, grid.energyStep, grid.nEnergyBins, weight);
    incrementBin(state.qBins, event.qOpt, grid.qMin, grid.qStep, grid.nQBins, weight);

    if (weight > 0 && thIdx >= 0 && eIdx >= 0) {
      const cell = eIdx * grid.nThetaBins + thIdx;
      const nextValue = state.h2d[cell] + weight;
      state.h2d[cell] = nextValue;
      if (nextValue > state.h2dMax) {
        state.h2dMax = nextValue;
      }
    }
  }

  const done = state.processed >= totalEvents;
  if (done && state.finishedAt === null) {
    state.finishedAt = Date.now();
  }
  return {
    done,
    progress: totalEvents > 0 ? state.processed / totalEvents : 1
  };
}

/**
 * Execute a complete Monte Carlo simulation synchronously (for tests and small runs).
 */
export function runMonteCarloSync(rawConfig = {}) {
  const state = createSimulationState(rawConfig);
  runSimulationStep(state, state.config.totalEvents);
  return state;
}

/**
 * Extract immutable summary statistics from a simulation state.
 */
export function summarizeSimulation(state) {
  return {
    processed: state.processed,
    totalEvents: state.config.totalEvents,
    validCount: state.validCount,
    rejectedCount: state.rejectedCount,
    validFraction: state.processed > 0 ? state.validCount / state.processed : 0,
    weightSum: state.weightSum,
    meanWeight: state.validCount > 0 ? state.weightSum / state.validCount : 0,
    h2dMax: state.h2dMax,
    rawB: finalizeStat(state.stats.rawB),
    b: finalizeStat(state.stats.b),
    d: finalizeStat(state.stats.d),
    thetaLab: finalizeStat(state.stats.thetaLab),
    ejectileEnergy: finalizeStat(state.stats.ejectileEnergy),
    qOpt: finalizeStat(state.stats.qOpt),
    di: finalizeStat(state.stats.di),
    df: finalizeStat(state.stats.df)
  };
}

/**
 * Compute the deterministic fixed-d analytic curve (thetaLab, ejectileEnergy) vs b.
 */
export function computeAnalyticCurve(rawConfig, fixedD, steps = 160) {
  const config = normalizeSimulationConfig(rawConfig);
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const b = config.bMax * Math.pow(u, 1.35);
    const event = deriveGeometry(b, fixedD, config.reaction);
    if (event.valid) {
      points.push({
        b,
        thetaLab: event.thetaLab,
        ejectileEnergy: event.ejectileEnergy,
        qOpt: event.qOpt
      });
    }
  }
  return points;
}

/**
 * Compute the Coulomb grazing angle landmark (purely for plot annotation, never used to filter events).
 */
export function computeGrazingTheta(rawConfig, fixedD = 0, r0) {
  const config = normalizeSimulationConfig(rawConfig);
  const { reaction, labEnergy } = config;
  const usedR0 = Number.isFinite(Number(r0)) && Number(r0) > 0 ? Number(r0) : config.grazingR0;
  const rg = usedR0 * (Math.cbrt(reaction.projectileMass) + Math.cbrt(reaction.targetMass));
  const ki = reaction.coulombConstant * reaction.projectileCharge * reaction.targetCharge;
  const ei = (labEnergy * reaction.targetMass) / (reaction.projectileMass + reaction.targetMass);
  const ai = ki / (2 * ei);
  if (!(rg > 2 * ai)) {
    return null;
  }
  const bg = Math.sqrt(rg * (rg - 2 * ai));
  const point = deriveGeometry(bg, fixedD, reaction);
  if (!point.valid) {
    return null;
  }
  return { bg, rg, thetaLab: point.thetaLab };
}

/**
 * Serialize metadata, summary statistics, and binned 1D/2D distributions to CSV.
 */
export function buildMonteCarloCsv(state) {
  const { config } = state;
  const { grid, channel } = config;
  const summary = summarizeSimulation(state);
  const lines = [
    "# Qopt Pure Monte Carlo Export",
    `# channel=${channel.id} (${channel.label})`,
    `# lab_energy_MeV=${config.labEnergy}`,
    `# events_processed=${summary.processed}, valid=${summary.validCount}, math_rejected=${summary.rejectedCount}`,
    `# b_sampling=${config.bSampling}, b_max_fm=${config.bMax}`,
    `# p_tr_mode=${config.pTrMode}, grazing_r0_fm=${config.grazingR0}, grazing_R_fm=${config.grazingRadius.toFixed(4)}, grazing_sigmaD_fm=${config.grazingSigmaD}, abs_diffuseness_fm=${config.absDiffuseness}, kappa_inv_fm=${config.tunnelKappa.toFixed(4)}, weight_sum=${summary.weightSum.toFixed(4)}`,
    `# d_sampling=${config.dSampling}, d_mean_fm=${config.dMean}, d_sigma_fm=${config.dSigma}, d_min_fm=${config.dMin}, d_max_fm=${config.dMax}`,
    `# seed=${config.seed}`,
    "# mean_b_fm=" + summary.b.mean.toFixed(4) + ", mean_theta_deg=" + summary.thetaLab.mean.toFixed(4) + ", mean_E_MeV=" + summary.ejectileEnergy.mean.toFixed(4) + ", mean_Qopt_MeV=" + summary.qOpt.mean.toFixed(4),
    "",
    "section,bin_center,bin_second,count"
  ];
  const formatWeight = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(6));

  for (let i = 0; i < grid.nThetaBins; i += 1) {
    const center = (grid.thetaMin + (i + 0.5) * grid.thetaStep).toFixed(2);
    lines.push(`theta_lab_deg,${center},,${formatWeight(state.thetaBins[i])}`);
  }
  for (let i = 0; i < grid.nEnergyBins; i += 1) {
    const center = (grid.energyMin + (i + 0.5) * grid.energyStep).toFixed(2);
    lines.push(`ejectile_energy_MeV,${center},,${formatWeight(state.energyBins[i])}`);
  }
  for (let i = 0; i < grid.nQBins; i += 1) {
    const center = (grid.qMin + (i + 0.5) * grid.qStep).toFixed(2);
    lines.push(`q_opt_MeV,${center},,${formatWeight(state.qBins[i])}`);
  }
  for (let eIdx = 0; eIdx < grid.nEnergyBins; eIdx += 1) {
    const eCenter = (grid.energyMin + (eIdx + 0.5) * grid.energyStep).toFixed(2);
    for (let thIdx = 0; thIdx < grid.nThetaBins; thIdx += 1) {
      const count = state.h2d[eIdx * grid.nThetaBins + thIdx];
      if (count > 0) {
        const thCenter = (grid.thetaMin + (thIdx + 0.5) * grid.thetaStep).toFixed(2);
        lines.push(`h2d_theta_energy,${thCenter},${eCenter},${formatWeight(count)}`);
      }
    }
  }
  return lines.join("\n") + "\n";
}
