function prepareCanvas(canvas, fallbackWidth = 420, fallbackHeight = 260) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(240, Math.round(rect.width || fallbackWidth));
  const height = Math.max(190, Math.round(rect.height || fallbackHeight));
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function palette() {
  const styles = getComputedStyle(document.body);
  const get = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    surface: get("--surface", "#ffffff"),
    plot: get("--plot-bg", "#ffffff"),
    ink: get("--ink", "#111827"),
    muted: get("--muted", "#4b5563"),
    line: get("--line", "#cfd8e3"),
    accent: get("--accent", "#b45309"),
    cyan: get("--cyan", "#0369a1"),
    danger: get("--danger", "#c2413b")
  };
}

function tickText(value) {
  if (Number.isInteger(value)) return String(value);
  if (Math.abs(value) >= 100) return value.toFixed(0);
  if (Math.abs(value) >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

function drawStepPath(ctx, bins, plot, peak, color, fill, drawingHeight) {
  if (!bins || bins.length === 0) return;
  const barWidth = plot.w / bins.length;
  const edgeX = (edge) => plot.x + edge * barWidth;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.setLineDash([]);
  if (fill) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.14;
    for (let index = 0; index < bins.length; index += 1) {
      const height = bins[index] / peak * drawingHeight;
      if (height > 0) ctx.fillRect(edgeX(index), plot.y + plot.h - height, Math.ceil(barWidth), height);
    }
    ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  for (let index = 0; index < bins.length; index += 1) {
    const x0 = edgeX(index);
    const x1 = edgeX(index + 1);
    const y = plot.y + plot.h - bins[index] / peak * drawingHeight;
    if (index === 0) ctx.moveTo(x0, plot.y + plot.h);
    ctx.lineTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.lineTo(plot.x + plot.w, plot.y + plot.h);
  ctx.stroke();
  ctx.restore();
}

function drawFrameAndY(ctx, colors, plot, peak) {
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(plot.x + 0.5, plot.y + 0.5, plot.w, plot.h);
  ctx.fillStyle = colors.muted;
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(String(Math.round(peak)), plot.x - 7, plot.y);
  ctx.textBaseline = "bottom";
  ctx.fillText("0", plot.x - 7, plot.y + plot.h);
}

function drawReference(ctx, colors, plot, options, valueX) {
  if (!Number.isFinite(options.referenceValue)) return;
  const value = options.referenceValue;
  if (value < options.min || value > options.max) return;
  const x = valueX(value);
  ctx.save();
  ctx.strokeStyle = colors.cyan;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(x, plot.y);
  ctx.lineTo(x, plot.y + plot.h);
  ctx.stroke();
  ctx.setLineDash([]);
  if (options.referenceLabel) {
    ctx.fillStyle = colors.cyan;
    ctx.textAlign = x > plot.x + plot.w * 0.65 ? "right" : "left";
    ctx.textBaseline = "top";
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(options.referenceLabel, x + (x > plot.x + plot.w * 0.65 ? -5 : 5), plot.y + 5);
  }
  ctx.restore();
}

function drawBottomAxis(ctx, colors, plot, width, height, options, valueX) {
  ctx.fillStyle = colors.ink;
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textBaseline = "top";
  const xTicks = Array.isArray(options.xTicks) ? options.xTicks : [options.min, (options.min + options.max) / 2, options.max];
  for (const tick of xTicks) {
    if (!Number.isFinite(tick) || tick < options.min || tick > options.max) continue;
    const x = valueX(tick);
    ctx.textAlign = Math.abs(x - plot.x) < 2 ? "left" : Math.abs(x - plot.x - plot.w) < 2 ? "right" : "center";
    ctx.fillText(tickText(tick), x, plot.y + plot.h + 7);
  }
  if (options.xLabel) {
    ctx.fillStyle = colors.ink;
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(options.xLabel, plot.x + plot.w / 2, height - 2);
  }
}

export function renderSamplingHistogram(canvas, validBins, invalidBins, options = {}) {
  const colors = palette();
  const { ctx, width, height } = prepareCanvas(canvas);
  const hasInvalid = options.hasInvalid === true && invalidBins?.some((value) => value > 0);
  const margin = { top: 25, right: 14, bottom: 45, left: 56 };
  const plot = {
    x: margin.left,
    y: margin.top,
    w: Math.max(100, width - margin.left - margin.right),
    h: Math.max(80, height - margin.top - margin.bottom)
  };
  const valueX = (value) => plot.x + (value - options.min) / (options.max - options.min) * plot.w;
  let peak = 1;
  for (let index = 0; index < validBins.length; index += 1) {
    peak = Math.max(peak, validBins[index] + (hasInvalid ? invalidBins[index] : 0));
  }
  const yMax = peak * 1.08;
  const drawingHeight = plot.h - (hasInvalid ? 25 : 14);

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.plot;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);

  if (hasInvalid) {
    const barWidth = plot.w / validBins.length;
    for (let index = 0; index < validBins.length; index += 1) {
      const validHeight = validBins[index] / yMax * drawingHeight;
      const invalidHeight = invalidBins[index] / yMax * drawingHeight;
      const x = plot.x + index * barWidth;
      const bottom = plot.y + plot.h;
      if (validHeight > 0) {
        ctx.fillStyle = options.color || colors.accent;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(x, bottom - validHeight, Math.ceil(barWidth), validHeight);
      }
      if (invalidHeight > 0) {
        ctx.fillStyle = colors.danger;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(x, bottom - validHeight - invalidHeight, Math.ceil(barWidth), invalidHeight);
      }
    }
    ctx.globalAlpha = 1;
    ctx.font = "11px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = options.color || colors.accent;
    ctx.fillRect(plot.x + 8, plot.y + 9, 10, 10);
    ctx.fillText("有效", plot.x + 23, plot.y + 7);
    ctx.fillStyle = colors.danger;
    ctx.fillRect(plot.x + 64, plot.y + 9, 10, 10);
    ctx.fillText("无物理意义，舍弃", plot.x + 79, plot.y + 7);
  } else {
    drawStepPath(ctx, validBins, plot, yMax, options.color || colors.accent, true, drawingHeight);
  }

  drawFrameAndY(ctx, colors, plot, peak);
  drawBottomAxis(ctx, colors, plot, width, height, options, valueX);
  drawReference(ctx, colors, plot, options, valueX);
}

export function renderMethodComparisonHistogram(canvas, directBins, rejectionBins, options = {}) {
  const colors = palette();
  const { ctx, width, height } = prepareCanvas(canvas, 720, 320);
  const margin = { top: 28, right: 18, bottom: 48, left: 62 };
  const plot = {
    x: margin.left,
    y: margin.top,
    w: Math.max(100, width - margin.left - margin.right),
    h: Math.max(90, height - margin.top - margin.bottom)
  };
  let peak = 1;
  for (const bins of [directBins, rejectionBins]) {
    for (const value of bins) peak = Math.max(peak, value);
  }
  const yMax = peak * 1.08;
  const drawingHeight = plot.h - 28;
  const valueX = (value) => plot.x + (value - options.min) / (options.max - options.min) * plot.w;

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.plot;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);
  drawStepPath(ctx, directBins, plot, yMax, colors.accent, true, drawingHeight);
  drawStepPath(ctx, rejectionBins, plot, yMax, colors.cyan, false, drawingHeight);
  drawFrameAndY(ctx, colors, plot, peak);
  drawBottomAxis(ctx, colors, plot, width, height, {
    ...options,
    xLabel: "反冲距离 d (fm)"
  }, valueX);

  ctx.font = "11px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = colors.accent;
  ctx.fillText("Box–Muller 变换", plot.x + 8, plot.y + 7);
  ctx.fillStyle = colors.cyan;
  ctx.fillText("指数提议接受–拒绝", plot.x + 132, plot.y + 7);
}

export function renderExcitationHistogram(canvas, distribution, options = {}) {
  const colors = palette();
  const { ctx, width, height } = prepareCanvas(canvas, 520, 340);
  const margin = { top: 60, right: 16, bottom: 58, left: 62 };
  const plot = {
    x: margin.left,
    y: margin.top,
    w: Math.max(100, width - margin.left - margin.right),
    h: Math.max(100, height - margin.top - margin.bottom)
  };
  const valueX = (q) => plot.x + (q - distribution.qMin) / (distribution.qMax - distribution.qMin) * plot.w;
  let peak = 1;
  for (const value of distribution.bins) peak = Math.max(peak, value);
  const yMax = peak * 1.08;

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.plot;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);
  drawStepPath(ctx, distribution.bins, plot, yMax, colors.accent, true, plot.h - 14);
  drawFrameAndY(ctx, colors, plot, peak);
  drawBottomAxis(ctx, colors, plot, width, height, {
    min: distribution.qMin,
    max: distribution.qMax,
    xTicks: [-25, -20, -15, -10, -5, 0, 5],
    xLabel: "Qopt (MeV)"
  }, valueX);

  ctx.fillStyle = colors.ink;
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("Ex in ²¹²Po* (MeV)", plot.x + plot.w / 2, 5);
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  for (const ex of [25, 20, 15, 10, 5, 0]) {
    const q = distribution.qgg - ex;
    const x = valueX(q);
    ctx.beginPath();
    ctx.strokeStyle = colors.ink;
    ctx.moveTo(x, plot.y - 5);
    ctx.lineTo(x, plot.y);
    ctx.stroke();
    ctx.textAlign = Math.abs(x - plot.x) < 2 ? "left" : Math.abs(x - plot.x - plot.w) < 2 ? "right" : "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(String(ex), x, plot.y - 9);
  }

  ctx.save();
  ctx.translate(14, plot.y + plot.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = colors.ink;
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("计数 / bin", 0, 0);
  ctx.restore();

  if (Number.isFinite(options.referenceEx)) {
    drawReference(ctx, colors, plot, {
      min: distribution.qMin,
      max: distribution.qMax,
      referenceValue: distribution.qgg - options.referenceEx,
      referenceLabel: `E_x,pk ${options.referenceEx.toFixed(2)} MeV`
    }, valueX);
  }
}

export function renderAngularHistogram(canvas, distribution, options = {}) {
  const colors = palette();
  const { ctx, width, height } = prepareCanvas(canvas, 520, 340);
  const margin = { top: 32, right: 16, bottom: 58, left: 66 };
  const plot = {
    x: margin.left,
    y: margin.top,
    w: Math.max(100, width - margin.left - margin.right),
    h: Math.max(100, height - margin.top - margin.bottom)
  };
  const valueX = (theta) => plot.x + (theta - distribution.thetaMin) / (distribution.thetaMax - distribution.thetaMin) * plot.w;
  const logMin = Math.log10(distribution.yMin);
  const logMax = Math.log10(distribution.yMax);
  const valueY = (value) => {
    const normalized = Math.max(distribution.yMin, Math.min(distribution.yMax, value));
    return plot.y + plot.h - (Math.log10(normalized) - logMin) / (logMax - logMin) * plot.h;
  };

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.plot;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);

  const barWidth = plot.w / distribution.bins.length;
  ctx.fillStyle = options.color || colors.accent;
  ctx.globalAlpha = 0.14;
  for (let index = 0; index < distribution.bins.length; index += 1) {
    if (distribution.bins[index] <= 0) continue;
    const y = valueY(distribution.bins[index]);
    ctx.fillRect(plot.x + index * barWidth, y, Math.ceil(barWidth), plot.y + plot.h - y);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = options.color || colors.accent;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(plot.x, plot.y + plot.h);
  for (let index = 0; index < distribution.bins.length; index += 1) {
    const x0 = plot.x + index * barWidth;
    const x1 = x0 + barWidth;
    const y = distribution.bins[index] > 0 ? valueY(distribution.bins[index]) : plot.y + plot.h;
    ctx.lineTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.lineTo(plot.x + plot.w, plot.y + plot.h);
  ctx.stroke();

  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(plot.x + 0.5, plot.y + 0.5, plot.w, plot.h);
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  for (const tick of [0.1, 1, 10, 100]) {
    const y = valueY(tick);
    ctx.strokeStyle = colors.line;
    ctx.beginPath();
    ctx.moveTo(plot.x, y);
    ctx.lineTo(plot.x + plot.w, y);
    ctx.stroke();
    ctx.fillStyle = colors.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const label = tick === 0.1 ? "10⁻¹" : tick === 1 ? "10⁰" : tick === 10 ? "10¹" : "10²";
    ctx.fillText(label, plot.x - 8, y);
  }
  drawBottomAxis(ctx, colors, plot, width, height, {
    min: distribution.thetaMin,
    max: distribution.thetaMax,
    xTicks: [0, 20, 40, 60, 80, 100, 120, 140, 160, 180],
    xLabel: "θ_lab (deg)"
  }, valueX);

  ctx.save();
  ctx.translate(15, plot.y + plot.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = colors.ink;
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("归一化计数 / bin", 0, 0);
  ctx.restore();

  if (Number.isFinite(options.referenceTheta)) {
    drawReference(ctx, colors, plot, {
      min: distribution.thetaMin,
      max: distribution.thetaMax,
      referenceValue: options.referenceTheta,
      referenceLabel: `θ_pk ${options.referenceTheta.toFixed(1)}°`
    }, valueX);
  }
}
