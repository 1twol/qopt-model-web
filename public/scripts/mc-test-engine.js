import { REACTION, deriveGeometry } from "./physics.js?v=63db71e-3";

export const DEFAULT_TEST_CONFIG = Object.freeze({
  labEnergy: 40.02,
  totalEvents: 200000,
  seed: 20261214,
  samplingMode: "b",
  grazingR0: 1.5,
  bSigma: 1.0,
  diCenter: null,
  diSigma: 1.2,
  dMean: 1.0,
  dSigma: 2.2,
  qgg: 4.593008
});

function finiteOr(value, fallback) {
  if (value === null || value === "") return fallback;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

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

export function createGaussianSampler(rng) {
  let spare = null;
  return function nextGaussian(mean = 0, sigma = 1) {
    if (sigma <= 0) return mean;
    if (spare !== null) {
      const z = spare;
      spare = null;
      return mean + sigma * z;
    }
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const angle = 2 * Math.PI * u2;
    spare = radius * Math.sin(angle);
    return mean + sigma * radius * Math.cos(angle);
  };
}

// Independent rejection sampler: exponential proposal on |Z|, then a random sign.
// For V ~ Exp(1), accept with probability exp[-(V - 1)^2 / 2].
export function createRejectionGaussianSampler(rng) {
  const stats = { proposals: 0, accepted: 0 };
  const sampler = function nextRejectionGaussian(mean = 0, sigma = 1) {
    if (sigma <= 0) return mean;
    for (;;) {
      const proposal = -Math.log(1 - rng());
      const acceptance = Math.exp(-0.5 * (proposal - 1) * (proposal - 1));
      stats.proposals += 1;
      if (rng() <= acceptance) {
        stats.accepted += 1;
        const sign = rng() < 0.5 ? -1 : 1;
        return mean + sigma * sign * proposal;
      }
    }
  };
  sampler.stats = stats;
  return sampler;
}

function entranceKinematics(labEnergy) {
  const reaction = Object.freeze({ ...REACTION, labEnergy });
  const ei = labEnergy * reaction.targetMass / (reaction.projectileMass + reaction.targetMass);
  const ki = reaction.coulombConstant * reaction.projectileCharge * reaction.targetCharge;
  const kf = reaction.coulombConstant * reaction.ejectileCharge * reaction.residueCharge;
  return { reaction, ei, ki, kf, ai: ki / (2 * ei) };
}

function createGrid(config) {
  const bSpan = Math.max(2, 4 * config.bSigma);
  const bMin = Math.min(0, config.grazingB - bSpan);
  const bMax = Math.max(config.grazingB + bSpan, config.grazingB + 2);
  const diAtBMax = config.ai + Math.sqrt(config.ai * config.ai + bMax * bMax);
  const diSpan = Math.max(2, 4 * config.diSigma);
  const diMin = config.samplingMode === "di"
    ? Math.min(0, config.diCenter - diSpan)
    : 2 * config.ai;
  const diMax = config.samplingMode === "di"
    ? Math.max(config.diCenter + diSpan, 2 * config.ai + 2)
    : Math.max(diAtBMax, config.grazingRadius + 2);
  const dSpan = Math.max(2, 4 * config.dSigma);
  const dMin = config.dMean - dSpan;
  const dMax = config.dMean + dSpan;
  const energyMax = 60;
  const energyStep = 1;
  const qMin = -25;
  const qMax = 5;

  return {
    thetaMin: 0,
    thetaMax: 180,
    nThetaBins: 90,
    thetaStep: 2,
    energyMin: 0,
    energyMax,
    energyStep,
    nEnergyBins: Math.round(energyMax / energyStep),
    qMin,
    qMax,
    nQBins: 96,
    qStep: (qMax - qMin) / 96,
    exMin: config.qgg - qMax,
    exMax: config.qgg - qMin,
    nExBins: 96,
    exStep: (qMax - qMin) / 96,
    bMin,
    bMax,
    nBBins: 60,
    bStep: (bMax - bMin) / 60,
    diMin,
    diMax,
    nDiBins: 60,
    diStep: (diMax - diMin) / 60,
    dMin,
    dMax,
    nDBins: 60,
    dStep: (dMax - dMin) / 60
  };
}

export function normalizeTestConfig(rawConfig = {}) {
  const labEnergy = clamp(finiteOr(rawConfig.labEnergy, DEFAULT_TEST_CONFIG.labEnergy), 20, 70);
  const { reaction, ei, ki, kf, ai } = entranceKinematics(labEnergy);
  const grazingR0 = clamp(finiteOr(rawConfig.grazingR0, DEFAULT_TEST_CONFIG.grazingR0), 1, 2.2);
  const grazingRadius = grazingR0 * (Math.cbrt(reaction.projectileMass) + Math.cbrt(reaction.targetMass));
  const grazingB = grazingRadius > 2 * ai ? Math.sqrt(grazingRadius * (grazingRadius - 2 * ai)) : 0;
  const samplingMode = rawConfig.samplingMode === "di" ? "di" : "b";
  const config = {
    channel: REACTION,
    reaction,
    labEnergy,
    totalEvents: Math.round(clamp(finiteOr(rawConfig.totalEvents, DEFAULT_TEST_CONFIG.totalEvents), 100, 1000000)),
    seed: (Number(rawConfig.seed) >>> 0) || DEFAULT_TEST_CONFIG.seed,
    samplingMode,
    gaussianMethod: rawConfig.gaussianMethod === "rejection" ? "rejection" : "box-muller",
    grazingR0,
    grazingRadius,
    grazingB,
    ei,
    ki,
    kf,
    ai,
    bSigma: clamp(finiteOr(rawConfig.bSigma, DEFAULT_TEST_CONFIG.bSigma), 0, 12),
    diCenter: clamp(finiteOr(rawConfig.diCenter, grazingRadius), 0, 60),
    diSigma: clamp(finiteOr(rawConfig.diSigma, DEFAULT_TEST_CONFIG.diSigma), 0, 12),
    dMean: clamp(finiteOr(rawConfig.dMean, DEFAULT_TEST_CONFIG.dMean), -12, 12),
    dSigma: clamp(finiteOr(rawConfig.dSigma, DEFAULT_TEST_CONFIG.dSigma), 0, 12),
    qgg: DEFAULT_TEST_CONFIG.qgg
  };
  config.grid = createGrid(config);
  return config;
}

export function impactParameterFromDi(di, configOrRaw = {}) {
  const config = configOrRaw.grid ? configOrRaw : normalizeTestConfig(configOrRaw);
  if (!(di >= 2 * config.ai)) return null;
  return Math.sqrt(Math.max(0, di * (di - 2 * config.ai)));
}

export function diFromImpactParameter(b, configOrRaw = {}) {
  const config = configOrRaw.grid ? configOrRaw : normalizeTestConfig(configOrRaw);
  return config.ai + Math.sqrt(config.ai * config.ai + b * b);
}

function createRunningStat() {
  return { count: 0, sum: 0, sumSq: 0, min: Infinity, max: -Infinity };
}

function pushRunningStat(stat, value) {
  if (!Number.isFinite(value)) return;
  stat.count += 1;
  stat.sum += value;
  stat.sumSq += value * value;
  stat.min = Math.min(stat.min, value);
  stat.max = Math.max(stat.max, value);
}

function finalizeStat(stat) {
  if (stat.count === 0) return { count: 0, mean: NaN, std: NaN, min: NaN, max: NaN };
  const mean = stat.sum / stat.count;
  return {
    count: stat.count,
    mean,
    std: Math.sqrt(Math.max(0, stat.sumSq / stat.count - mean * mean)),
    min: stat.min,
    max: stat.max
  };
}

function incrementBin(array, value, min, step, nBins) {
  const index = Math.floor((value - min) / step);
  if (index >= 0 && index < nBins && Number.isFinite(value)) {
    array[index] += 1;
    return index;
  }
  return -1;
}

export function createTestSimulationState(rawConfig = {}) {
  const config = normalizeTestConfig(rawConfig);
  const { grid } = config;
  const randomSeed = config.gaussianMethod === "rejection" ? (config.seed ^ 0x9e3779b9) >>> 0 : config.seed;
  return {
    config,
    rng: mulberry32(randomSeed),
    gaussian: null,
    processed: 0,
    validCount: 0,
    rejectedCount: 0,
    rejectionReasons: {
      negativeB: 0,
      noRealB: 0,
      nonpositiveDf: 0,
      negativeTi: 0,
      nonpositiveEf: 0,
      nonfinite: 0
    },
    h2d: new Float64Array(grid.nThetaBins * grid.nEnergyBins),
    h2dMax: 0,
    rawBBins: new Float64Array(grid.nBBins),
    bBins: new Float64Array(grid.nBBins),
    rejectedBBins: new Float64Array(grid.nBBins),
    rawDiBins: new Float64Array(grid.nDiBins),
    diBins: new Float64Array(grid.nDiBins),
    rejectedDiBins: new Float64Array(grid.nDiBins),
    rawDBins: new Float64Array(grid.nDBins),
    dBins: new Float64Array(grid.nDBins),
    rejectedDBins: new Float64Array(grid.nDBins),
    thetaBins: new Float64Array(grid.nThetaBins),
    energyBins: new Float64Array(grid.nEnergyBins),
    qBins: new Float64Array(grid.nQBins),
    exBins: new Float64Array(grid.nExBins),
    excitationValues: [],
    stats: {
      rawB: createRunningStat(),
      b: createRunningStat(),
      rawDi: createRunningStat(),
      di: createRunningStat(),
      rawD: createRunningStat(),
      d: createRunningStat(),
      thetaLab: createRunningStat(),
      ejectileEnergy: createRunningStat(),
      qOpt: createRunningStat(),
      excitationEnergy: createRunningStat()
    },
    startedAt: Date.now(),
    finishedAt: null
  };
}

function reject(state, reason, { b, sampledDi, d }) {
  state.rejectedCount += 1;
  state.rejectionReasons[reason] += 1;
  const { grid } = state.config;
  if (b !== null) incrementBin(state.rejectedBBins, b, grid.bMin, grid.bStep, grid.nBBins);
  incrementBin(state.rejectedDiBins, sampledDi, grid.diMin, grid.diStep, grid.nDiBins);
  incrementBin(state.rejectedDBins, d, grid.dMin, grid.dStep, grid.nDBins);
}

export function runTestSimulationStep(state, batchSize = 10000) {
  const { config, rng } = state;
  const { grid } = config;
  if (state.gaussian === null) {
    state.gaussian = config.gaussianMethod === "rejection"
      ? createRejectionGaussianSampler(rng)
      : createGaussianSampler(rng);
  }
  const target = Math.min(config.totalEvents, state.processed + batchSize);

  while (state.processed < target) {
    state.processed += 1;
    let b;
    let sampledDi;
    if (config.samplingMode === "b") {
      b = state.gaussian(config.grazingB, config.bSigma);
      sampledDi = diFromImpactParameter(b, config);
    } else {
      sampledDi = state.gaussian(config.diCenter, config.diSigma);
      b = impactParameterFromDi(sampledDi, config);
    }
    const d = state.gaussian(config.dMean, config.dSigma);
    const rejectSample = (reason) => reject(state, reason, { b, sampledDi, d });

    pushRunningStat(state.stats.rawD, d);
    incrementBin(state.rawDBins, d, grid.dMin, grid.dStep, grid.nDBins);
    pushRunningStat(state.stats.rawDi, sampledDi);
    incrementBin(state.rawDiBins, sampledDi, grid.diMin, grid.diStep, grid.nDiBins);
    if (b !== null) {
      pushRunningStat(state.stats.rawB, b);
      incrementBin(state.rawBBins, b, grid.bMin, grid.bStep, grid.nBBins);
    }

    if (b === null) {
      rejectSample("noRealB");
      continue;
    }
    if (b < 0) {
      rejectSample("negativeB");
      continue;
    }

    const event = deriveGeometry(b, d, config.reaction);
    if (event.df <= 0) {
      rejectSample("nonpositiveDf");
      continue;
    }
    if (event.ti < 0) {
      rejectSample("negativeTi");
      continue;
    }
    if (Number.isFinite(event.ef) && event.ef <= 0) {
      rejectSample("nonpositiveEf");
      continue;
    }
    if (!event.valid) {
      rejectSample("nonfinite");
      continue;
    }

    const excitationEnergy = config.qgg - event.qOpt;
    state.excitationValues.push(excitationEnergy);
    state.validCount += 1;
    incrementBin(state.bBins, b, grid.bMin, grid.bStep, grid.nBBins);
    incrementBin(state.diBins, event.di, grid.diMin, grid.diStep, grid.nDiBins);
    incrementBin(state.dBins, d, grid.dMin, grid.dStep, grid.nDBins);
    pushRunningStat(state.stats.b, b);
    pushRunningStat(state.stats.di, event.di);
    pushRunningStat(state.stats.d, d);
    pushRunningStat(state.stats.thetaLab, event.thetaLab);
    pushRunningStat(state.stats.ejectileEnergy, event.ejectileEnergy);
    pushRunningStat(state.stats.qOpt, event.qOpt);
    pushRunningStat(state.stats.excitationEnergy, excitationEnergy);

    const thetaIndex = incrementBin(state.thetaBins, event.thetaLab, grid.thetaMin, grid.thetaStep, grid.nThetaBins);
    const energyIndex = incrementBin(state.energyBins, event.ejectileEnergy, grid.energyMin, grid.energyStep, grid.nEnergyBins);
    incrementBin(state.qBins, event.qOpt, grid.qMin, grid.qStep, grid.nQBins);
    incrementBin(state.exBins, excitationEnergy, grid.exMin, grid.exStep, grid.nExBins);
    if (thetaIndex >= 0 && energyIndex >= 0) {
      const cell = energyIndex * grid.nThetaBins + thetaIndex;
      state.h2d[cell] += 1;
      state.h2dMax = Math.max(state.h2dMax, state.h2d[cell]);
    }
  }

  const done = state.processed >= config.totalEvents;
  if (done && state.finishedAt === null) state.finishedAt = Date.now();
  return { done, progress: state.processed / config.totalEvents };
}

export function runTestMonteCarloSync(rawConfig = {}) {
  const state = createTestSimulationState(rawConfig);
  runTestSimulationStep(state, state.config.totalEvents);
  return state;
}

export function summarizeTestSimulation(state) {
  return {
    processed: state.processed,
    totalEvents: state.config.totalEvents,
    validCount: state.validCount,
    rejectedCount: state.rejectedCount,
    validFraction: state.processed > 0 ? state.validCount / state.processed : 0,
    rejectionReasons: { ...state.rejectionReasons },
    rawB: finalizeStat(state.stats.rawB),
    b: finalizeStat(state.stats.b),
    rawDi: finalizeStat(state.stats.rawDi),
    di: finalizeStat(state.stats.di),
    rawD: finalizeStat(state.stats.rawD),
    d: finalizeStat(state.stats.d),
    thetaLab: finalizeStat(state.stats.thetaLab),
    ejectileEnergy: finalizeStat(state.stats.ejectileEnergy),
    qOpt: finalizeStat(state.stats.qOpt),
    excitationEnergy: finalizeStat(state.stats.excitationEnergy)
  };
}

function compareHistogramsKs(directBins, rejectionBins) {
  const directCount = directBins.reduce((sum, value) => sum + value, 0);
  const rejectionCount = rejectionBins.reduce((sum, value) => sum + value, 0);
  if (directCount <= 0 || rejectionCount <= 0) {
    return { distance: Infinity, threshold: 0, pass: false, directCount, rejectionCount };
  }
  let directCumulative = 0;
  let rejectionCumulative = 0;
  let distance = 0;
  for (let index = 0; index < directBins.length; index += 1) {
    directCumulative += directBins[index] / directCount;
    rejectionCumulative += rejectionBins[index] / rejectionCount;
    distance = Math.max(distance, Math.abs(directCumulative - rejectionCumulative));
  }
  // Two-sample Kolmogorov–Smirnov reference threshold at approximately 5%.
  const threshold = 1.36 * Math.sqrt((directCount + rejectionCount) / (directCount * rejectionCount));
  return { distance, threshold, pass: distance < threshold, directCount, rejectionCount };
}

export function compareTestSamplingMethods(rawConfig = {}) {
  const normalized = normalizeTestConfig(rawConfig);
  const common = { ...rawConfig, totalEvents: normalized.totalEvents };
  const direct = runTestMonteCarloSync({ ...common, gaussianMethod: "box-muller" });
  const rejection = runTestMonteCarloSync({ ...common, gaussianMethod: "rejection" });
  const directSummary = summarizeTestSimulation(direct);
  const rejectionSummary = summarizeTestSimulation(rejection);
  const check = {
    id: "d",
    label: "反冲距离 d",
    unit: "fm",
    directStat: directSummary.rawD,
    rejectionStat: rejectionSummary.rawD,
    directBins: direct.rawDBins,
    rejectionBins: rejection.rawDBins,
    ...compareHistogramsKs(direct.rawDBins, rejection.rawDBins)
  };
  const rejectionStats = rejection.gaussian?.stats || { proposals: 0, accepted: 0 };
  return {
    direct,
    rejection,
    directSummary,
    rejectionSummary,
    check,
    checks: [check],
    pass: check.pass,
    rejectionEfficiency: rejectionStats.proposals > 0 ? rejectionStats.accepted / rejectionStats.proposals : NaN
  };
}

export const DEFAULT_EX_BIN_WIDTH = 0.3125;
export const EX_BIN_WIDTH_OPTIONS = Object.freeze([0.1, 0.2, 0.25, DEFAULT_EX_BIN_WIDTH, 0.5, 1]);

export function normalizeExcitationBinWidth(value) {
  const numeric = Number(value);
  return EX_BIN_WIDTH_OPTIONS.find((width) => Math.abs(width - numeric) < 1e-12) ?? DEFAULT_EX_BIN_WIDTH;
}

export function buildExcitationDistribution(state, rawBinWidth = DEFAULT_EX_BIN_WIDTH) {
  const { config } = state;
  const binWidth = normalizeExcitationBinWidth(rawBinWidth);
  const qMin = config.grid.qMin;
  const qMax = config.grid.qMax;
  const nBins = Math.round((qMax - qMin) / binWidth);
  const bins = new Float64Array(nBins);
  let inWindow = 0;
  for (const excitationEnergy of state.excitationValues) {
    const q = config.qgg - excitationEnergy;
    if (incrementBin(bins, q, qMin, binWidth, nBins) >= 0) inWindow += 1;
  }
  return {
    bins,
    binWidth,
    nBins,
    qMin,
    qMax,
    exMin: config.qgg - qMax,
    exMax: config.qgg - qMin,
    qgg: config.qgg,
    inWindow
  };
}

export function buildExcitationCsv(state, rawBinWidth = DEFAULT_EX_BIN_WIDTH) {
  const distribution = buildExcitationDistribution(state, rawBinWidth);
  const { config } = state;
  const lines = [
    "# Qopt Model 03 Po-212 excitation-energy distribution",
    "# gaussian_sampling=Box-Muller transform; direct_sampling=true",
    `# channel=${config.channel.id}; lab_energy_MeV=${config.labEnergy}; seed=${config.seed}`,
    `# Q_range_MeV=${distribution.qMin},${distribution.qMax}; Ex_range_MeV=${distribution.exMin},${distribution.exMax}`,
    `# bin_width_MeV=${distribution.binWidth}; bins=${distribution.nBins}; events_in_window=${distribution.inWindow}`,
    "Q_bin_left_MeV,Q_bin_center_MeV,Ex_bin_center_MeV,count"
  ];
  for (let index = 0; index < distribution.nBins; index += 1) {
    const qLeft = distribution.qMin + index * distribution.binWidth;
    const qCenter = qLeft + distribution.binWidth / 2;
    lines.push(`${qLeft.toFixed(6)},${qCenter.toFixed(6)},${(config.qgg - qCenter).toFixed(6)},${distribution.bins[index]}`);
  }
  return lines.join("\n") + "\n";
}

export const ANGULAR_Y_MIN = 0.1;
export const ANGULAR_Y_MAX = 100;

export function buildAngularDistribution(state) {
  const { grid } = state.config;
  let maxCount = 0;
  let inWindow = 0;
  for (const count of state.thetaBins) {
    maxCount = Math.max(maxCount, count);
    inWindow += count;
  }
  const bins = new Float64Array(state.thetaBins.length);
  if (maxCount > 0) {
    for (let index = 0; index < bins.length; index += 1) {
      bins[index] = state.thetaBins[index] / maxCount * ANGULAR_Y_MAX;
    }
  }
  return {
    bins,
    maxCount,
    inWindow,
    thetaMin: grid.thetaMin,
    thetaMax: grid.thetaMax,
    binWidth: grid.thetaStep,
    yMin: ANGULAR_Y_MIN,
    yMax: ANGULAR_Y_MAX
  };
}

// Main peak descriptors: maximum-bin position and linearly interpolated half-height crossings.
export function buildMainShapeDescriptors(bins, min, binWidth) {
  let peakIndex = -1;
  let peakValue = 0;
  for (let index = 0; index < bins.length; index += 1) {
    if (bins[index] > peakValue) {
      peakValue = bins[index];
      peakIndex = index;
    }
  }
  if (peakIndex < 0) {
    return { valid: false, peakX: NaN, peakValue: 0, halfValue: NaN, leftX: NaN, rightX: NaN, fwhm: NaN };
  }
  const xAt = (index) => min + (index + 0.5) * binWidth;
  const halfValue = peakValue / 2;
  const crossing = (leftIndex, rightIndex) => xAt(leftIndex)
    + (halfValue - bins[leftIndex]) * binWidth / (bins[rightIndex] - bins[leftIndex]);
  let leftX = NaN;
  let rightX = NaN;
  for (let index = peakIndex; index > 0; index -= 1) {
    if (bins[index - 1] <= halfValue) {
      leftX = crossing(index - 1, index);
      break;
    }
  }
  for (let index = peakIndex; index < bins.length - 1; index += 1) {
    if (bins[index + 1] <= halfValue) {
      rightX = crossing(index, index + 1);
      break;
    }
  }
  return {
    valid: Number.isFinite(leftX) && Number.isFinite(rightX),
    peakX: xAt(peakIndex),
    peakValue,
    halfValue,
    leftX,
    rightX,
    fwhm: rightX - leftX
  };
}

export function computeTestAnalyticCurve(rawConfig, fixedD, steps = 180) {
  const config = normalizeTestConfig(rawConfig);
  const bMax = Math.max(25, config.grazingB + 4 * config.bSigma);
  const points = [];
  for (let index = 0; index <= steps; index += 1) {
    const b = bMax * Math.pow(index / steps, 1.35);
    const event = deriveGeometry(b, fixedD, config.reaction);
    if (event.valid) {
      points.push({ b, thetaLab: event.thetaLab, ejectileEnergy: event.ejectileEnergy, qOpt: event.qOpt });
    }
  }
  return points;
}

export function buildTestMonteCarloCsv(state) {
  const { config } = state;
  const { grid } = config;
  const summary = summarizeTestSimulation(state);
  const lines = [
    "# Qopt Model 03 Grazing Gaussian Monte Carlo",
    `# channel=${config.channel.id} (${config.channel.label})`,
    `# lab_energy_MeV=${config.labEnergy}`,
    `# sampling_mode=${config.samplingMode}; gaussian_method=${config.gaussianMethod}; no_2pi_b_weight=true; no_transfer_probability_weight=true`,
    `# grazing_r0_fm=${config.grazingR0}; grazing_Di_fm=${config.grazingRadius.toFixed(6)}; grazing_b_fm=${config.grazingB.toFixed(6)}; ai_fm=${config.ai.toFixed(6)}`,
    `# b_center_fm=${config.grazingB.toFixed(6)}; b_sigma_fm=${config.bSigma}; Di_center_fm=${config.diCenter}; Di_sigma_fm=${config.diSigma}`,
    `# d_mean_fm=${config.dMean}; d_sigma_fm=${config.dSigma}; Qgg_MeV=${config.qgg}; Ex_equals_Qgg_minus_Qopt=true`,
    `# events=${summary.processed}; accepted=${summary.validCount}; rejected=${summary.rejectedCount}`,
    `# rejection_negative_b=${summary.rejectionReasons.negativeB}; rejection_no_real_b=${summary.rejectionReasons.noRealB}; rejection_nonpositive_Df=${summary.rejectionReasons.nonpositiveDf}; rejection_negative_Ti=${summary.rejectionReasons.negativeTi}; rejection_nonpositive_Ef=${summary.rejectionReasons.nonpositiveEf}; rejection_nonfinite=${summary.rejectionReasons.nonfinite}`,
    `# seed=${config.seed}`,
    "",
    "section,bin_center,bin_second,count"
  ];

  const add1d = (name, bins, min, step) => {
    for (let index = 0; index < bins.length; index += 1) {
      lines.push(`${name},${(min + (index + 0.5) * step).toFixed(6)},,${bins[index]}`);
    }
  };
  add1d("b_raw_fm", state.rawBBins, grid.bMin, grid.bStep);
  add1d("b_accepted_fm", state.bBins, grid.bMin, grid.bStep);
  add1d("Di_raw_fm", state.rawDiBins, grid.diMin, grid.diStep);
  add1d("Di_accepted_fm", state.diBins, grid.diMin, grid.diStep);
  add1d("d_raw_fm", state.rawDBins, grid.dMin, grid.dStep);
  add1d("d_accepted_fm", state.dBins, grid.dMin, grid.dStep);
  add1d("theta_accepted_deg", state.thetaBins, grid.thetaMin, grid.thetaStep);
  add1d("theta_normalized_peak100", buildAngularDistribution(state).bins, grid.thetaMin, grid.thetaStep);
  add1d("alpha_energy_accepted_MeV", state.energyBins, grid.energyMin, grid.energyStep);
  add1d("Qopt_accepted_MeV", state.qBins, grid.qMin, grid.qStep);
  add1d("Po212_excitation_accepted_MeV", state.exBins, grid.exMin, grid.exStep);

  for (let energyIndex = 0; energyIndex < grid.nEnergyBins; energyIndex += 1) {
    const energy = grid.energyMin + (energyIndex + 0.5) * grid.energyStep;
    for (let thetaIndex = 0; thetaIndex < grid.nThetaBins; thetaIndex += 1) {
      const count = state.h2d[energyIndex * grid.nThetaBins + thetaIndex];
      if (count > 0) {
        const theta = grid.thetaMin + (thetaIndex + 0.5) * grid.thetaStep;
        lines.push(`h2d_theta_energy,${theta.toFixed(4)},${energy.toFixed(4)},${count}`);
      }
    }
  }
  return lines.join("\n") + "\n";
}
