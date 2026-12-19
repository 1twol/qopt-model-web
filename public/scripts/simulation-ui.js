export function createSimulationLoop(step, refresh, pauseButton) {
  let frame = null;
  let lastPaint = -Infinity;

  function cancel() {
    cancelAnimationFrame(frame);
    frame = null;
  }

  function tick() {
    const started = performance.now();
    let done;
    do {
      done = step(1500).done;
    } while (!done && performance.now() - started < 6);

    if (done || started - lastPaint >= 90) {
      refresh();
      lastPaint = started;
    }
    if (done) {
      frame = null;
      pauseButton.disabled = true;
      pauseButton.textContent = "已完成";
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  function start() {
    cancel();
    lastPaint = -Infinity;
    frame = requestAnimationFrame(tick);
  }

  return { start, cancel };
}

export function bindHeatmap(canvas, readout, getMetrics, getState) {
  const marker = document.createElement("span");
  marker.className = "bin-marker";
  marker.hidden = true;
  canvas.after(marker);
  const hint = readout.textContent;
  let selected = null;

  function reset() {
    selected = null;
    marker.hidden = true;
    readout.textContent = hint;
  }

  function update() {
    const state = getState();
    if (!selected || !state) return;
    const { grid } = getMetrics();
    const { column, row } = selected;
    const theta = grid.thetaMin + (column + 0.5) * grid.thetaStep;
    const energy = grid.energyMin + (row + 0.5) * grid.energyStep;
    const count = state.h2d[row * grid.nThetaBins + column];
    const weighted = state.config.pTrMode && state.config.pTrMode !== "none";
    const value = weighted ? "加权计数 " + count.toFixed(2) : "计数 " + count.toLocaleString("zh-CN");
    readout.textContent = `θ = ${theta.toFixed(1)}° · E = ${energy.toFixed(2)} MeV · ${value}`;
  }

  function point(event) {
    const metrics = getMetrics();
    if (!metrics) return;
    const { plotRect, grid } = metrics;
    const rect = canvas.getBoundingClientRect();
    const cellWidth = plotRect.w / grid.nThetaBins;
    const cellHeight = plotRect.h / grid.nEnergyBins;
    const column = Math.floor((event.clientX - rect.left - plotRect.x) / cellWidth);
    const row = Math.floor((plotRect.y + plotRect.h - event.clientY + rect.top) / cellHeight);
    if (column < 0 || column >= grid.nThetaBins || row < 0 || row >= grid.nEnergyBins) {
      if (selected) reset();
      return;
    }
    if (selected?.column === column && selected.row === row) return;
    selected = { column, row };
    const left = canvas.offsetLeft + plotRect.x + column * cellWidth;
    const top = canvas.offsetTop + plotRect.y + plotRect.h - (row + 1) * cellHeight;
    marker.style.transform = `translate(${left}px, ${top}px)`;
    marker.style.width = cellWidth + "px";
    marker.style.height = cellHeight + "px";
    marker.hidden = false;
    update();
  }

  canvas.addEventListener("pointerdown", point);
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") reset();
  });
  window.addEventListener("resize", reset);
  return { reset, update };
}

const toggle = document.querySelector(".panel-toggle");
toggle.addEventListener("click", () => {
  const expanded = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", String(!expanded));
  toggle.textContent = expanded ? "调整模拟参数" : "收起参数";
});
