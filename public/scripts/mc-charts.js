const PRL_RAINBOW_STOPS = [
  { t: 0.0, rgb: [0, 0, 128] },
  { t: 0.14, rgb: [0, 48, 214] },
  { t: 0.3, rgb: [0, 168, 255] },
  { t: 0.46, rgb: [18, 208, 120] },
  { t: 0.62, rgb: [176, 228, 28] },
  { t: 0.76, rgb: [255, 222, 0] },
  { t: 0.88, rgb: [255, 112, 0] },
  { t: 0.95, rgb: [224, 16, 0] },
  { t: 1.0, rgb: [128, 0, 0] }
];

function readThemePalette() {
  const styles = getComputedStyle(document.documentElement);
  const bodyStyles = document.body ? getComputedStyle(document.body) : styles;
  const get = (name, fallback) =>
    bodyStyles.getPropertyValue(name).trim() || styles.getPropertyValue(name).trim() || fallback;
  const isDark = document.body ? document.body.classList.contains("is-dark") : false;
  return {
    isDark,
    page: get("--page", "#f4f6f8"),
    surface: get("--surface", "#ffffff"),
    plotBg: get("--plot-bg", isDark ? "#0d1822" : "#ffffff"),
    ink: get("--ink", isDark ? "#e5e9e8" : "#111827"),
    muted: get("--muted", isDark ? "#8c9ca7" : "#4b5563"),
    frame: get("--frame", isDark ? "#647a88" : "#111827"),
    line: get("--line", isDark ? "#263946" : "#cfd8e3"),
    accent: get("--accent", isDark ? "#e4b66a" : "#b45309"),
    cyan: get("--cyan", isDark ? "#7bc4d5" : "#0e7490"),
    curveMain: get("--curve-main", isDark ? "#f8fafc" : "#111827"),
    curveRef: get("--curve-ref", isDark ? "#94a3b8" : "#475569")
  };
}

function prepareCanvas(canvas, fallbackWidth, fallbackHeight) {
  const rect = canvas.getBoundingClientRect();
  const cssWidth = Math.max(240, Math.round(rect.width || canvas.clientWidth || fallbackWidth));
  const cssHeight = Math.max(160, Math.round(rect.height || canvas.clientHeight || fallbackHeight));
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const targetWidth = Math.round(cssWidth * dpr);
  const targetHeight = Math.round(cssHeight * dpr);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: cssWidth, height: cssHeight };
}

function samplePrlRainbow(t) {
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 0; i < PRL_RAINBOW_STOPS.length - 1; i += 1) {
    const a = PRL_RAINBOW_STOPS[i];
    const b = PRL_RAINBOW_STOPS[i + 1];
    if (clamped <= b.t || i === PRL_RAINBOW_STOPS.length - 2) {
      const span = Math.max(1e-6, b.t - a.t);
      const frac = Math.max(0, Math.min(1, (clamped - a.t) / span));
      const r = Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * frac);
      const g = Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * frac);
      const bl = Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * frac);
      return `rgb(${r}, ${g}, ${bl})`;
    }
  }
  return "rgb(128, 0, 0)";
}

function formatTick(value) {
  if (Math.abs(value) >= 10 || Number.isInteger(value)) {
    return String(Math.round(value * 10) / 10);
  }
  return value.toFixed(1);
}

function formatCountLabel(value) {
  if (!(value > 0)) {
    return "0";
  }
  if (value >= 100 || Math.abs(value - Math.round(value)) < 1e-6) {
    return String(Math.round(value));
  }
  return value >= 10 ? value.toFixed(1) : value.toFixed(2);
}

function drawCurvePath(ctx, points, toX, toY, strokeStyle, dashed, width = 2) {
  if (!points || points.length < 2) {
    return;
  }
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = strokeStyle;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.setLineDash(dashed ? [5, 4] : []);
  ctx.beginPath();
  let started = false;
  for (const pt of points) {
    const x = toX(pt.thetaLab);
    const y = toY(pt.ejectileEnergy);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawInwardTicks(ctx, rect, frameColor, { xMin, xMax, xMajor, xMinor, yMin, yMax, yMajor, yMinor }) {
  const toX = (v) => rect.x + ((v - xMin) / (xMax - xMin)) * rect.w;
  const toY = (v) => rect.y + rect.h - ((v - yMin) / (yMax - yMin)) * rect.h;

  ctx.save();
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 1;

  for (let v = xMin; v <= xMax + 1e-6; v += xMinor) {
    const x = Math.round(toX(v)) + 0.5;
    const isMajor = Math.abs((v - xMin) / xMajor - Math.round((v - xMin) / xMajor)) < 1e-4;
    const len = isMajor ? 6 : 3.2;
    ctx.beginPath();
    ctx.moveTo(x, rect.y);
    ctx.lineTo(x, rect.y + len);
    ctx.moveTo(x, rect.y + rect.h);
    ctx.lineTo(x, rect.y + rect.h - len);
    ctx.stroke();
  }

  for (let v = yMin; v <= yMax + 1e-6; v += yMinor) {
    const y = Math.round(toY(v)) + 0.5;
    const isMajor = Math.abs((v - yMin) / yMajor - Math.round((v - yMin) / yMajor)) < 1e-4;
    const len = isMajor ? 6 : 3.2;
    ctx.beginPath();
    ctx.moveTo(rect.x, y);
    ctx.lineTo(rect.x + len, y);
    ctx.moveTo(rect.x + rect.w, y);
    ctx.lineTo(rect.x + rect.w - len, y);
    ctx.stroke();
  }

  ctx.lineWidth = 1.25;
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w, rect.h);
  ctx.restore();
}

function drawPrlColorbar(ctx, palette, barRect, scaleMode, maxVal) {
  for (let py = 0; py < barRect.h; py += 1) {
    const frac = 1 - py / Math.max(1, barRect.h - 1);
    ctx.fillStyle = samplePrlRainbow(frac);
    ctx.fillRect(barRect.x, barRect.y + py, barRect.w, 1.5);
  }

  ctx.save();
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(barRect.x + 0.5, barRect.y + 0.5, barRect.w, barRect.h);

  ctx.fillStyle = palette.ink;
  ctx.font = "11.5px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  if (scaleMode === "log") {
    const majorDecades = [
      { exp: -3, label: "10⁻³" },
      { exp: -2, label: "10⁻²" },
      { exp: -1, label: "10⁻¹" },
      { exp: 0, label: "1" }
    ];
    for (const dec of majorDecades) {
      const t = (dec.exp + 3) / 3;
      const y = Math.round(barRect.y + barRect.h * (1 - t)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(barRect.x, y);
      ctx.lineTo(barRect.x + 5, y);
      ctx.moveTo(barRect.x + barRect.w - 5, y);
      ctx.lineTo(barRect.x + barRect.w + 4, y);
      ctx.stroke();
      ctx.fillText(dec.label, barRect.x + barRect.w + 7, y);
    }
    for (let exp = -3; exp < 0; exp += 1) {
      for (let m = 2; m <= 9; m += 1) {
        const t = (Math.log10(m) + exp + 3) / 3;
        const y = Math.round(barRect.y + barRect.h * (1 - t)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(barRect.x, y);
        ctx.lineTo(barRect.x + 2.8, y);
        ctx.moveTo(barRect.x + barRect.w - 2.8, y);
        ctx.lineTo(barRect.x + barRect.w, y);
        ctx.stroke();
      }
    }
  } else {
    for (let i = 0; i <= 4; i += 1) {
      const t = i / 4;
      const y = Math.round(barRect.y + barRect.h * (1 - t)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(barRect.x, y);
      ctx.lineTo(barRect.x + 5, y);
      ctx.moveTo(barRect.x + barRect.w - 5, y);
      ctx.lineTo(barRect.x + barRect.w + 4, y);
      ctx.stroke();
      ctx.fillText(formatCountLabel(maxVal * t), barRect.x + barRect.w + 7, y);
    }
  }

  ctx.save();
  ctx.translate(barRect.x + barRect.w + 56, barRect.y + barRect.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = palette.muted;
  ctx.font = "600 11.5px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    scaleMode === "log" ? "相对密度 d²N / dθ dE (归一化 10⁻³–1)" : "格点计数 d²N / dθ dE (线性)",
    0,
    0
  );
  ctx.restore();
  ctx.restore();
}

/**
 * Render PRL-style 2D phase-space heatmap H(theta_lab, E_ej) with 3-decade rainbow colorbar,
 * 4-sided inward ticks, E(Q_opt) curve, and optional theta_grazing reference landmark.
 */
export function renderHeatmapCanvas(canvas, state, options = {}) {
  const palette = readThemePalette();
  const { ctx, width, height } = prepareCanvas(canvas, 780, 450);
  const { config } = state;
  const { grid } = config;
  const scaleMode = options.scaleMode === "linear" ? "linear" : "log";
  const showCurves = options.showCurves !== false;
  const grazingTheta = Number.isFinite(options.grazingTheta) ? options.grazingTheta : null;
  const grazingLabel = typeof options.grazingLabel === "string"
    ? options.grazingLabel
    : `θ_grazing = ${Number.isFinite(grazingTheta) ? grazingTheta.toFixed(1) : "--"}°`;

  const margin = { top: 20, right: 94, bottom: 52, left: 60 };
  const plotW = Math.max(120, width - margin.left - margin.right);
  const plotH = Math.max(120, height - margin.top - margin.bottom);
  const plotRect = { x: margin.left, y: margin.top, w: plotW, h: plotH };

  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = palette.plotBg;
  ctx.fillRect(plotRect.x, plotRect.y, plotRect.w, plotRect.h);

  const toX = (theta) => plotRect.x + ((theta - grid.thetaMin) / (grid.thetaMax - grid.thetaMin)) * plotRect.w;
  const toY = (energy) => plotRect.y + plotRect.h - ((energy - grid.energyMin) / (grid.energyMax - grid.energyMin)) * plotRect.h;

  const maxVal = state.h2dMax > 0 ? state.h2dMax : 1;
  const cellW = plotRect.w / grid.nThetaBins;
  const cellH = plotRect.h / grid.nEnergyBins;

  for (let eIdx = 0; eIdx < grid.nEnergyBins; eIdx += 1) {
    const y = plotRect.y + plotRect.h - (eIdx + 1) * cellH;
    const rowOffset = eIdx * grid.nThetaBins;
    for (let thIdx = 0; thIdx < grid.nThetaBins; thIdx += 1) {
      const count = state.h2d[rowOffset + thIdx];
      if (count <= 0) continue;
      const ratio = count / maxVal;
      const norm = scaleMode === "log"
        ? Math.max(0, Math.min(1, (Math.log10(Math.max(1e-3, ratio)) + 3) / 3))
        : Math.max(0, Math.min(1, ratio));
      ctx.fillStyle = samplePrlRainbow(norm);
      ctx.fillRect(plotRect.x + thIdx * cellW, y, Math.ceil(cellW + 0.35), Math.ceil(cellH + 0.35));
    }
  }

  // Analytic curves + PRL landmarks clipped cleanly to plot box
  if (showCurves) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotRect.x, plotRect.y, plotRect.w, plotRect.h);
    ctx.clip();

    if (grazingTheta !== null && grazingTheta >= grid.thetaMin && grazingTheta <= grid.thetaMax) {
      const gx = Math.round(toX(grazingTheta)) + 0.5;
      ctx.save();
      ctx.strokeStyle = palette.curveRef;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, plotRect.y);
      ctx.lineTo(gx, plotRect.y + plotRect.h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.curveRef;
      ctx.font = "italic 600 12px Georgia, serif";
      ctx.textAlign = gx > plotRect.x + plotRect.w * 0.78 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText(grazingLabel, gx + (gx > plotRect.x + plotRect.w * 0.78 ? -6 : 6), plotRect.y + 10);
      ctx.restore();
    }

    const halo = palette.isDark ? "rgba(13, 24, 34, 0.78)" : "rgba(255, 255, 255, 0.82)";
    if (options.curveZero) {
      drawCurvePath(ctx, options.curveZero, toX, toY, halo, true, 3.0);
      drawCurvePath(ctx, options.curveZero, toX, toY, palette.curveRef, true, 1.5);
    }
    if (options.curveD0) {
      drawCurvePath(ctx, options.curveD0, toX, toY, halo, false, 3.8);
      drawCurvePath(ctx, options.curveD0, toX, toY, palette.curveMain, false, 2.1);

      const labelPt = options.curveD0.find((pt) => pt.thetaLab >= 24 && pt.thetaLab <= 45) ?? options.curveD0[Math.floor(options.curveD0.length * 0.65)];
      if (labelPt) {
        const lx = Math.max(plotRect.x + 14, Math.min(plotRect.x + plotRect.w - 72, toX(labelPt.thetaLab)));
        const ly = Math.max(plotRect.y + 24, toY(labelPt.ejectileEnergy) - 10);
        ctx.save();
        ctx.fillStyle = palette.isDark ? "rgba(13, 24, 34, 0.82)" : "rgba(255, 255, 255, 0.88)";
        ctx.fillRect(lx - 4, ly - 15, 56, 17);
        ctx.fillStyle = palette.curveMain;
        ctx.font = "italic 600 12px Georgia, serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText("E(Q_opt)", lx, ly);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Compact PRL-style channel badge inside top-left corner
  ctx.save();
  const badgeText = `${config.channel.label} · E_lab = ${config.labEnergy.toFixed(2)} MeV`;
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  const badgeWidth = ctx.measureText(badgeText).width + 16;
  ctx.fillStyle = palette.isDark ? "rgba(13, 24, 34, 0.85)" : "rgba(255, 255, 255, 0.9)";
  ctx.fillRect(plotRect.x + 10, plotRect.y + 10, badgeWidth, 22);
  ctx.fillStyle = palette.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, plotRect.x + 18, plotRect.y + 21);
  ctx.restore();

  if (options.hoverBin && options.hoverBin.thIdx >= 0 && options.hoverBin.eIdx >= 0) {
    const hx = plotRect.x + options.hoverBin.thIdx * cellW;
    const hy = plotRect.y + plotRect.h - (options.hoverBin.eIdx + 1) * cellH;
    ctx.save();
    ctx.strokeStyle = palette.frame;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(hx, hy, cellW, cellH);
    ctx.restore();
  }

  const eMajor = grid.energyMax > 80 ? 20 : 10;
  const eMinor = grid.energyMax > 80 ? 5 : 2;
  drawInwardTicks(ctx, plotRect, palette.frame, {
    xMin: grid.thetaMin,
    xMax: grid.thetaMax,
    xMajor: 20,
    xMinor: 5,
    yMin: grid.energyMin,
    yMax: grid.energyMax,
    yMajor: eMajor,
    yMinor: eMinor
  });

  ctx.fillStyle = palette.ink;
  ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let deg = 0; deg <= 180; deg += 20) {
    ctx.fillText(String(deg), toX(deg), plotRect.y + plotRect.h + 8);
  }

  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let e = 0; e <= grid.energyMax; e += eMajor) {
    ctx.fillText(String(e), plotRect.x - 8, toY(e));
  }

  ctx.fillStyle = palette.ink;
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`θ_lab (deg) · ${config.channel.ejectile}`, plotRect.x + plotRect.w / 2, height - 4);

  ctx.save();
  ctx.translate(16, plotRect.y + plotRect.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`E_${config.channel.ejectile} (MeV)`, 0, 0);
  ctx.restore();

  drawPrlColorbar(
    ctx,
    palette,
    { x: plotRect.x + plotRect.w + 12, y: plotRect.y, w: 18, h: plotRect.h },
    scaleMode,
    maxVal
  );

  return { plotRect, grid };
}

/**
 * Render a compact PRL-style 1D distribution histogram with 4-sided inward ticks.
 */
export function renderHistogramCanvas(canvas, bins, options) {
  const palette = readThemePalette();
  const { ctx, width, height } = prepareCanvas(canvas, 340, 215);
  const {
    min,
    max,
    color = palette.cyan,
    xLabel = "",
    referenceValue = null,
    referenceLabel = "",
    overlayBins = null
  } = options;

  const margin = { top: 18, right: 14, bottom: 40, left: 48 };
  const plotW = Math.max(80, width - margin.left - margin.right);
  const plotH = Math.max(60, height - margin.top - margin.bottom);
  const plotRect = { x: margin.left, y: margin.top, w: plotW, h: plotH };

  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = palette.plotBg;
  ctx.fillRect(plotRect.x, plotRect.y, plotRect.w, plotRect.h);

  let peak = 0;
  for (let i = 0; i < bins.length; i += 1) {
    if (bins[i] > peak) peak = bins[i];
  }
  if (!(peak > 0)) peak = 1;

  const barW = plotRect.w / Math.max(1, bins.length);
  const maxBarH = Math.max(20, plotRect.h - 22);

  if (overlayBins && overlayBins.length === bins.length) {
    let overlayPeak = 0;
    for (let i = 0; i < overlayBins.length; i += 1) {
      if (overlayBins[i] > overlayPeak) overlayPeak = overlayBins[i];
    }
    if (overlayPeak > 0) {
      ctx.save();
      ctx.strokeStyle = palette.curveRef;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < overlayBins.length; i += 1) {
        const x0 = plotRect.x + i * barW;
        const x1 = x0 + barW;
        const y = plotRect.y + plotRect.h - (overlayBins[i] / overlayPeak) * maxBarH;
        if (i === 0) ctx.moveTo(x0, plotRect.y + plotRect.h);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
      }
      ctx.lineTo(plotRect.x + plotRect.w, plotRect.y + plotRect.h);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = palette.isDark ? 0.28 : 0.18;
  for (let i = 0; i < bins.length; i += 1) {
    if (bins[i] <= 0) continue;
    const h = (bins[i] / peak) * maxBarH;
    ctx.fillRect(plotRect.x + i * barW, plotRect.y + plotRect.h - h, Math.ceil(barW), h);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  for (let i = 0; i < bins.length; i += 1) {
    const x0 = plotRect.x + i * barW;
    const x1 = x0 + barW;
    const y = plotRect.y + plotRect.h - (bins[i] / peak) * maxBarH;
    if (i === 0) ctx.moveTo(x0, plotRect.y + plotRect.h);
    ctx.lineTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.lineTo(plotRect.x + plotRect.w, plotRect.y + plotRect.h);
  ctx.stroke();
  ctx.restore();

  if (Number.isFinite(referenceValue) && referenceValue >= min && referenceValue <= max) {
    const rx = plotRect.x + ((referenceValue - min) / (max - min)) * plotW;
    ctx.save();
    ctx.strokeStyle = palette.curveRef;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(rx, plotRect.y);
    ctx.lineTo(rx, plotRect.y + plotH);
    ctx.stroke();
    if (referenceLabel) {
      ctx.fillStyle = palette.ink;
      ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = rx > plotRect.x + plotW * 0.65 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText(referenceLabel, rx + (rx > plotRect.x + plotW * 0.65 ? -5 : 5), plotRect.y + 4);
    }
    ctx.restore();
  }

  const span = Math.max(1e-6, max - min);
  drawInwardTicks(ctx, plotRect, palette.frame, {
    xMin: min,
    xMax: max,
    xMajor: span / 4,
    xMinor: span / 16,
    yMin: 0,
    yMax: 1,
    yMajor: 0.5,
    yMinor: 0.25
  });

  ctx.fillStyle = palette.muted;
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(formatCountLabel(peak), plotRect.x - 6, plotRect.y);
  ctx.textBaseline = "bottom";
  ctx.fillText("0", plotRect.x - 6, plotRect.y + plotRect.h);

  const midVal = 0.5 * (min + max);
  ctx.fillStyle = palette.ink;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(formatTick(min), plotRect.x, plotRect.y + plotRect.h + 5);
  ctx.textAlign = "center";
  ctx.fillText(formatTick(midVal), plotRect.x + plotRect.w / 2, plotRect.y + plotRect.h + 5);
  ctx.textAlign = "right";
  ctx.fillText(formatTick(max), plotRect.x + plotRect.w, plotRect.y + plotRect.h + 5);

  if (xLabel) {
    ctx.fillStyle = palette.ink;
    ctx.font = "600 11.5px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(xLabel, plotRect.x + plotRect.w / 2, height - 2);
  }
}

/**
 * Export a canvas element as a PNG download without network or inline scripts.
 */
export function exportCanvasPng(canvas, filename) {
  const url = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
