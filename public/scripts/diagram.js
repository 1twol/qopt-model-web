import { deriveGeometry, nuclearRadius } from "./physics.js?v=63db71e-3";

const SVG_NS = "http://www.w3.org/2000/svg";
const R_ALPHA = nuclearRadius(4);
const R_TRITON = nuclearRadius(3);
const R_BI = nuclearRadius(209);
const R_LI_CLUSTER = R_ALPHA + R_TRITON;
const ALPHA_MASS = 4;
const TRITON_MASS = 3;
const LI_MASS = ALPHA_MASS + TRITON_MASS;
const TARGET_X = 748;
const TARGET_Y = 248;
const SCALE = 13;
const TARGET_RADIUS = R_BI * SCALE;
const LEFT_EDGE = 42;
const RIGHT_EDGE = 1058;
const MU = 6.79 * 931.49410242;
const K_IN = 1.43996448 * 3 * 83;
const K_OUT = 1.43996448 * 2 * 84;
const E_IN = 38.72;

function svgElement(tag, attributes = {}, text = "") {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text) element.textContent = text;
  return element;
}

function append(parent, tag, attributes = {}, text = "") {
  const element = svgElement(tag, attributes, text);
  parent.appendChild(element);
  return element;
}

function line(parent, x1, y1, x2, y2, attributes = {}) {
  return append(parent, "line", { x1, y1, x2, y2, ...attributes });
}

function circle(parent, x, y, radius, attributes = {}) {
  return append(parent, "circle", { cx: x, cy: y, r: radius, ...attributes });
}

function text(parent, x, y, value, attributes = {}) {
  return append(parent, "text", { x, y, ...attributes }, value);
}

function mathLabel(parent, x, y, base, subscript = "", attributes = {}) {
  const element = text(parent, x, y, "", attributes);
  element.appendChild(svgElement("tspan", { "font-style": "italic" }, base));
  if (subscript) element.appendChild(svgElement("tspan", { "baseline-shift": "sub", "font-size": "68%" }, subscript));
  return element;
}

function readDiagramPalette() {
  const styles = getComputedStyle(document.documentElement);
  const get = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    ink: get("--ink", "#122d3d"),
    muted: get("--muted", "#435c69"),
    accent: get("--accent", "#006f6b"),
    cyan: get("--cyan", "#086b9b"),
    panel: get("--diagram-panel", "#f4f8fa"),
    panelLine: get("--diagram-panel-line", "#c4d5dd"),
    grid: get("--diagram-grid", "#b8cbd4"),
    axis: get("--diagram-axis", "#718996"),
    targetFill: get("--diagram-target-fill", "#dce9ee"),
    targetStroke: get("--diagram-target-stroke", "#7b96a4"),
    clusterFill: get("--diagram-cluster-fill", "#e3f0f4"),
    alphaFill: get("--diagram-alpha-fill", "#d3eaf1"),
    tritonFill: get("--diagram-triton-fill", "#f4e7ce"),
    nodeCore: get("--diagram-node-core", "#fff"),
    dotCore: get("--diagram-dot-core", "#122d3d")
  };
}

function pathFromPoints(points) {
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
}

function orbit({ b, k, energy, incoming = false }) {
  const startRadius = 60;
  const speed = Math.sqrt(2 * (energy - k / startRadius) / MU);
  let x = -startRadius;
  let y = -b;
  let vx = speed;
  let vy = 0;
  let time = 0;
  const points = [];
  let minimumRadius = Infinity;
  let closest = null;
  let minimumIndex = -1;
  let steps = 0;
  let radius = Math.hypot(x, y);

  while (time < 3400) {
    if (radius < minimumRadius) {
      minimumRadius = radius;
      if (!closest) closest = [x, y];
      closest[0] = x;
      closest[1] = y;
    } else if (minimumIndex === -1) {
      minimumIndex = points.length;
      points.push(closest);
      if (incoming) break;
    }
    if (steps % 64 === 0 && (incoming || minimumIndex !== -1)) points.push([x, y]);
    steps += 1;

    const accelerationX = k * x / (MU * radius ** 3);
    const accelerationY = k * y / (MU * radius ** 3);
    const dt = Math.min(0.025, 0.0018 * Math.max(radius, 1));
    x += vx * dt + 0.5 * accelerationX * dt * dt;
    y += vy * dt + 0.5 * accelerationY * dt * dt;

    const nextRadius = Math.hypot(x, y);
    const nextAccelerationX = k * x / (MU * nextRadius ** 3);
    const nextAccelerationY = k * y / (MU * nextRadius ** 3);
    vx += 0.5 * (accelerationX + nextAccelerationX) * dt;
    vy += 0.5 * (accelerationY + nextAccelerationY) * dt;
    time += dt;
    radius = nextRadius;
    if (minimumIndex !== -1 && radius > 95) break;
  }

  return { points, minimumIndex };
}

function mapPoints(points, targetX, targetY, scale) {
  return points.map(([x, y]) => [targetX + x * scale, targetY + y * scale]);
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function makeTrack(points) {
  const distances = [0];
  let total = 0;

  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    distances.push(total);
  }

  return { points, distances, total };
}

function pointAtTrack(track, progress) {
  if (!track || track.points.length === 0) return [0, 0];
  if (track.points.length === 1 || track.total === 0) return track.points[0];

  const targetDistance = clamp01(progress) * track.total;
  let low = 0;
  let high = track.distances.length - 1;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (track.distances[middle] < targetDistance) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  const index = Math.max(1, low);
  const startDistance = track.distances[index - 1];
  const segmentDistance = track.distances[index] - startDistance || 1;
  const segmentProgress = (targetDistance - startDistance) / segmentDistance;
  const start = track.points[index - 1];
  const end = track.points[index];

  return [
    start[0] + (end[0] - start[0]) * segmentProgress,
    start[1] + (end[1] - start[1]) * segmentProgress
  ];
}

function smoothstep(start, end, value) {
  const t = clamp01((value - start) / (end - start || 1));
  return t * t * (3 - 2 * t);
}

function trimVisibleTrack(points, offset) {
  const visible = [];

  for (const point of points) {
    if (point[0] < -30 || point[0] > 1130 || point[1] + offset < -30 || point[1] + offset > 498) break;
    visible.push(point);
  }

  return visible.length >= 2 ? visible : points.slice(0, Math.min(2, points.length));
}

function trimIncomingTrack(points) {
  const startIndex = points.findIndex(([x]) => x >= 190);
  return startIndex >= 0 ? points.slice(startIndex) : points;
}

function findClusterPoint(points) {
  return points.find(([x]) => x > 220) ?? points[Math.floor(points.length * 0.5)];
}

function lithiumClusterCenters(centerX, centerY, angle) {
  const alphaRadius = R_ALPHA * SCALE;
  const tritonRadius = R_TRITON * SCALE;
  const separation = alphaRadius + tritonRadius;
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const alphaOffset = -(TRITON_MASS / LI_MASS) * separation;
  const tritonOffset = (ALPHA_MASS / LI_MASS) * separation;
  const alphaX = centerX + directionX * alphaOffset;
  const alphaY = centerY + directionY * alphaOffset;
  const tritonX = centerX + directionX * tritonOffset;
  const tritonY = centerY + directionY * tritonOffset;

  return {
    alpha: [alphaX, alphaY],
    triton: [tritonX, tritonY],
    envelope: [(alphaX + tritonX) / 2, (alphaY + tritonY) / 2],
    separation
  };
}

function drawStaticLithiumCluster(geometry, labels, centerX, centerY, colors) {
  const alphaRadius = R_ALPHA * SCALE;
  const tritonRadius = R_TRITON * SCALE;
  const centers = lithiumClusterCenters(centerX, centerY, 0);

  circle(geometry, centers.envelope[0], centers.envelope[1], centers.separation, {
    fill: colors.clusterFill,
    "fill-opacity": ".92",
    stroke: colors.cyan,
    "stroke-width": 1.4
  });
  circle(geometry, centers.alpha[0], centers.alpha[1], alphaRadius, {
    fill: colors.alphaFill,
    stroke: colors.cyan,
    "stroke-width": 1.2
  });
  circle(geometry, centers.triton[0], centers.triton[1], tritonRadius, {
    fill: colors.tritonFill,
    stroke: colors.accent,
    "stroke-width": 1.2
  });
  text(labels, centers.alpha[0], centers.alpha[1] + 5, "α", { class: "svg-nucleus", "text-anchor": "middle" });
  text(labels, centers.triton[0], centers.triton[1] + 5, "t", { class: "svg-nucleus", "text-anchor": "middle" });
}

const APPROACH_END = 0.42;
const SPLIT_END = 0.54;
const ABSORB_END = 0.70;
const OUTGOING_START = 0.64;
export const TRANSFER_TIME = 0.57;

function trail(layer, track, stroke) {
  return append(layer, "path", {
    d: pathFromPoints(track.points), fill: "none", stroke, "stroke-width": 2.4,
    pathLength: 1, "stroke-dasharray": "1 1"
  });
}

function particle(layer, radius, fill, stroke, label, offset) {
  const group = append(layer, "g");
  circle(group, 0, 0, radius, { fill, stroke, "stroke-width": 1.6, "fill-opacity": 0.85 });
  if (offset) circle(group, 0, 0, 3, { fill: stroke });
  if (label) text(group, 0, offset || 6, label, { class: "svg-key", "text-anchor": "middle" });
  return group;
}

function createScene(frame) {
  const layer = document.querySelector("#diagram-animation");
  const colors = frame.colors;
  layer.replaceChildren();
  const phase = text(layer, 1055, 38 - frame.offset, "", { class: "svg-callout", "text-anchor": "end" });
  const incoming = trail(layer, frame.incomingTrack, colors.accent);
  const outgoing = trail(layer, frame.outgoingTrack, colors.cyan);
  const lithium = particle(layer, nuclearRadius(7) * SCALE, colors.clusterFill, colors.cyan, "⁷Li", 0);
  const alpha = particle(layer, R_ALPHA * SCALE, colors.alphaFill, colors.cyan, "α", -29);
  const triton = particle(layer, R_TRITON * SCALE, colors.tritonFill, colors.accent, "", 42);
  const label = text(layer, TARGET_X, TARGET_Y - 8, "", { class: "svg-key", "text-anchor": "middle" });
  const subtitle = text(layer, TARGET_X, TARGET_Y + 23, "", { class: "svg-small", "text-anchor": "middle" });
  const pulse = circle(layer, TARGET_X, TARGET_Y, TARGET_RADIUS, {
    fill: "none", stroke: colors.accent, "stroke-width": 2
  });
  const distance = append(layer, "g");
  const [liX, liY] = frame.perihelionScreen;
  const [alphaX, alphaY] = frame.outgoingStart;
  circle(distance, liX, liY, 6, { fill: "none", stroke: colors.accent });
  circle(distance, alphaX, alphaY, 6, { fill: "none", stroke: colors.cyan });
  if (frame.dValue !== 0) {
    line(distance, liX, liY, alphaX, alphaY, { stroke: colors.accent, "stroke-width": 2 });
  }
  const band = frame.insetBand;
  const arrow = line(document.querySelector("#diagram-inset"), band.startX, band.y, band.startX, band.y, {
    stroke: colors.accent, "stroke-width": 2.5, "marker-end": "url(#arrow-amber)"
  });
  return { layer, phase, incoming, outgoing, lithium, alpha, triton, label, subtitle, pulse, distance, arrow };
}

function fade(element, opacity) {
  const value = opacity.toFixed(3);
  if (element.getAttribute("opacity") !== value) element.setAttribute("opacity", value);
}

function move(element, position, opacity, scale = 1) {
  fade(element, opacity);
  if (opacity > 0) element.setAttribute("transform", `translate(${position[0]} ${position[1]}) scale(${scale})`);
}

function between(start, end, amount) {
  return start.map((value, index) => value + (end[index] - value) * amount);
}

export function renderReactionAnimation(frame, progress) {
  const scene = frame.scene ??= createScene(frame);
  const phase = progress < APPROACH_END ? "⁷Li 入射"
    : progress < OUTGOING_START ? "团簇分离"
      : progress < ABSORB_END ? "俘获 t" : "α 出射";
  if (scene.phase.textContent !== phase) {
    scene.phase.textContent = phase;
    scene.label.textContent = progress < ABSORB_END ? "²⁰⁹Bi" : "²¹²Po*";
    scene.subtitle.textContent = progress < ABSORB_END ? "靶核" : "激发态";
  }
  scene.layer.dataset.progress = progress.toFixed(3);
  const approach = clamp01(progress / APPROACH_END);
  const travel = 1 - (1 - approach) ** 1.35;
  const split = smoothstep(APPROACH_END, SPLIT_END, progress);
  const capture = smoothstep(0.59, ABSORB_END, progress);
  const escape = clamp01((progress - OUTGOING_START) / (0.96 - OUTGOING_START)) ** 1.25;
  const contact = smoothstep(0.34, SPLIT_END, progress);
  const pulse = smoothstep(ABSORB_END, 0.84, progress);
  for (const group of frame.contactLayers) fade(group, contact);
  for (const group of frame.transferLayers) fade(group, contact * (1 - capture));
  scene.incoming.setAttribute("stroke-dashoffset", 1 - travel);
  scene.outgoing.setAttribute("stroke-dashoffset", 1 - escape);
  move(scene.lithium, pointAtTrack(frame.incomingTrack, travel), 1 - split);
  const alpha = escape > 0 ? pointAtTrack(frame.outgoingTrack, escape)
    : between(frame.perihelionScreen, frame.outgoingStart, split);
  fade(scene.alpha.lastElementChild, smoothstep(0.66, 0.74, progress));
  move(scene.alpha, alpha, split * (1 - smoothstep(0.92, 0.97, progress)));
  const triton = between(frame.perihelionScreen, frame.tritonStart, split);
  move(scene.triton, between(triton, frame.targetSurface, capture), split * (1 - capture), 1 - 0.5 * capture);
  fade(scene.pulse, progress < ABSORB_END ? 0 : (1 - pulse) * 0.8);
  scene.pulse.setAttribute("r", TARGET_RADIUS + 26 * pulse);
  fade(scene.distance, smoothstep(OUTGOING_START, 0.74, progress));
  const { startX, endX } = frame.insetBand;
  scene.arrow.setAttribute("x2", startX + (endX - startX) * split);
  fade(scene.arrow, frame.dValue === 0 ? 0 : split);
  return phase;
}

let lastIncoming;

function incomingOrbitFor(impact) {
  if (lastIncoming?.impact !== impact) {
    lastIncoming = { impact, orbit: orbit({ b: impact, k: K_IN, energy: E_IN, incoming: true }) };
  }
  return lastIncoming.orbit;
}

export function renderReactionDiagram(state, mode = "animation") {
  const geometry = document.querySelector("#diagram-geometry");
  const labels = document.querySelector("#diagram-labels");
  const colors = readDiagramPalette();
  const isStatic = mode === "static";
  geometry.replaceChildren();
  labels.replaceChildren();

  const sign = Math.sign(state.b);
  const asymptoteY = TARGET_Y - state.b * SCALE;
  const incomingOrbit = incomingOrbitFor(state.b);
  const incomingMinimum = incomingOrbit.points[incomingOrbit.minimumIndex];
  const incomingMinimumRadius = Math.hypot(incomingMinimum[0], incomingMinimum[1]);
  const incomingScale = state.di / incomingMinimumRadius;
  const incomingPoints = incomingOrbit.points
    .slice(0, incomingOrbit.minimumIndex + 1)
    .map(([x, y]) => [x * incomingScale, y * incomingScale]);
  const incomingScreen = mapPoints(incomingPoints, TARGET_X, TARGET_Y, SCALE);
  const perihelionScreen = incomingScreen[incomingScreen.length - 1];

  const offset = state.b * 8.3;
  document.querySelector("#orbit-view").setAttribute("viewBox", `0 ${-offset} 1100 480`);

  const outgoingA = K_OUT / (2 * state.ef);
  const outgoingB = Math.abs(state.b) < 1e-9
    ? 0
    : Math.sqrt(Math.max(0, state.df * (state.df - 2 * outgoingA)));
  const outgoingBIsMirrored = Math.sign(state.b || 1) * outgoingB;
  const outgoingOrbit = orbit({ b: outgoingBIsMirrored, k: K_OUT, energy: state.ef });
  const outgoingMinimum = outgoingOrbit.points[outgoingOrbit.minimumIndex];
  const outgoingMinimumRadius = Math.hypot(outgoingMinimum[0], outgoingMinimum[1]);
  const rotation = Math.atan2(incomingMinimum[1], incomingMinimum[0]) - Math.atan2(outgoingMinimum[1], outgoingMinimum[0]);
  const outgoingScale = state.df / outgoingMinimumRadius;
  const outgoingPoints = outgoingOrbit.points
    .slice(outgoingOrbit.minimumIndex)
    .map(([x, y]) => {
      const rotatedX = x * Math.cos(rotation) - y * Math.sin(rotation);
      const rotatedY = x * Math.sin(rotation) + y * Math.cos(rotation);
      return [rotatedX * outgoingScale, rotatedY * outgoingScale];
    });
  const outgoingScreen = mapPoints(outgoingPoints, TARGET_X, TARGET_Y, SCALE);
  const outgoingStart = outgoingScreen[0];

  line(geometry, LEFT_EDGE, TARGET_Y, RIGHT_EDGE, TARGET_Y, {
    stroke: colors.grid,
    "stroke-width": 1,
    "stroke-dasharray": "4 7"
  });
  text(labels, 973, TARGET_Y - 11, "束流轴", { class: "svg-small" });
  text(labels, 42, 38 - offset, "散射平面 · 质心系示意", { class: "svg-small" });

  line(geometry, 85, TARGET_Y, 85, asymptoteY, { stroke: colors.accent, "stroke-width": 1.4 });
  line(geometry, 80, TARGET_Y, 90, TARGET_Y, { stroke: colors.accent });
  line(geometry, 80, asymptoteY, 90, asymptoteY, { stroke: colors.accent });
  line(geometry, 85, asymptoteY, TARGET_X - 180, asymptoteY, {
    stroke: colors.axis,
    "stroke-width": 1,
    "stroke-dasharray": "5 6"
  });

  if (sign === 0) {
    mathLabel(labels, 103, TARGET_Y - 15, "b", "", { class: "svg-math" });
    text(labels, 123, TARGET_Y - 15, "= 0", { class: "svg-small" });
  } else {
    mathLabel(labels, 103, (TARGET_Y + asymptoteY) / 2 + 6, "b", "", { class: "svg-math svg-key-math" });
  }

  append(geometry, "path", {
    d: pathFromPoints(incomingScreen),
    fill: "none",
    stroke: colors.accent,
    "stroke-width": isStatic ? 2.2 : 1.8,
    "stroke-linecap": "round",
    "marker-end": "url(#arrow-amber)",
    opacity: isStatic ? "1" : ".32"
  });
  append(geometry, "path", {
    d: pathFromPoints(outgoingScreen),
    fill: "none",
    stroke: colors.cyan,
    "stroke-width": isStatic ? 2.2 : 1.8,
    "stroke-linecap": "round",
    "marker-end": "url(#arrow-cyan)",
    opacity: isStatic ? "1" : ".32"
  });

  if (isStatic) {
    const clusterPoint = findClusterPoint(incomingScreen);
    text(labels, clusterPoint[0], clusterPoint[1] - R_LI_CLUSTER * SCALE - 18, "入射 ⁷Li", {
      class: "svg-key",
      "text-anchor": "middle"
    });
    drawStaticLithiumCluster(geometry, labels, clusterPoint[0], clusterPoint[1], colors);
  }

  circle(geometry, TARGET_X, TARGET_Y, TARGET_RADIUS, {
    fill: colors.targetFill,
    stroke: colors.targetStroke,
    "stroke-width": 1.4
  });
  if (isStatic) {
    text(labels, TARGET_X, TARGET_Y - 8, "²⁰⁹Bi", { class: "svg-key", "text-anchor": "middle" });
    text(labels, TARGET_X, TARGET_Y + 23, "靶核", { class: "svg-small", "text-anchor": "middle" });
    text(labels, TARGET_X + 172, TARGET_Y + 54, "俘获 t → ²¹²Po*", {
      class: "svg-small",
      "text-anchor": "middle"
    });
  }

  const contactGeometry = append(geometry, "g", { "data-role": "contact" });
  const contactLabels = append(labels, "g", { "data-role": "contact" });
  const transferGeometry = append(geometry, "g", { "data-role": "transfer" });
  const transferLabels = append(labels, "g", { "data-role": "transfer" });
  if (isStatic) {
    for (const layer of [contactGeometry, contactLabels, transferGeometry, transferLabels]) {
      layer.setAttribute("opacity", "1");
    }
  }

  line(contactGeometry, TARGET_X, TARGET_Y, outgoingStart[0], outgoingStart[1], {
    stroke: colors.cyan,
    "stroke-width": 1,
    "stroke-dasharray": "3 5"
  });
  const towardTargetX = TARGET_X - perihelionScreen[0];
  const towardTargetY = TARGET_Y - perihelionScreen[1];
  const towardTargetLength = Math.hypot(towardTargetX, towardTargetY);
  const unitTowardTargetX = towardTargetX / towardTargetLength;
  const unitTowardTargetY = towardTargetY / towardTargetLength;
  const targetSurfaceX = TARGET_X - unitTowardTargetX * TARGET_RADIUS;
  const targetSurfaceY = TARGET_Y - unitTowardTargetY * TARGET_RADIUS;
  const clusterCenterX = perihelionScreen[0];
  const clusterCenterY = perihelionScreen[1];
  const alphaShiftX = outgoingStart[0] - clusterCenterX;
  const alphaShiftY = outgoingStart[1] - clusterCenterY;
  const tritonCenterX = clusterCenterX - (4 / 3) * alphaShiftX;
  const tritonCenterY = clusterCenterY - (4 / 3) * alphaShiftY;
  const alphaDistanceFromLi = Math.hypot(alphaShiftX, alphaShiftY);
  const tritonDistanceFromLi = Math.hypot(tritonCenterX - clusterCenterX, tritonCenterY - clusterCenterY);
  const clusterEnvelopeRadius = Math.max(
    R_LI_CLUSTER * SCALE,
    alphaDistanceFromLi + R_ALPHA * SCALE,
    tritonDistanceFromLi + R_TRITON * SCALE
  );
  const tritonMarker = [tritonCenterX, tritonCenterY];

  circle(transferGeometry, clusterCenterX, clusterCenterY, clusterEnvelopeRadius, {
    fill: "none",
    stroke: colors.cyan,
    "stroke-width": 1.2,
    "stroke-dasharray": "3 4"
  });
  circle(contactGeometry, clusterCenterX, clusterCenterY, 3, { fill: colors.dotCore });
  circle(transferGeometry, tritonMarker[0], tritonMarker[1], 2.5, { fill: colors.accent });
  line(transferGeometry, tritonMarker[0], tritonMarker[1], targetSurfaceX, targetSurfaceY, {
    stroke: colors.accent,
    "stroke-width": 1.2,
    "stroke-dasharray": "3 5",
    "marker-end": "url(#arrow-amber)"
  });
  if (isStatic && Math.abs(state.b) > 6) text(transferLabels, (perihelionScreen[0] + TARGET_X) / 2 + 65, (perihelionScreen[1] + TARGET_Y) / 2 - 16 * sign, "t 转移", {
    class: "svg-small",
    "text-anchor": "middle"
  });
  if (isStatic) {
    circle(contactGeometry, tritonMarker[0], tritonMarker[1], R_TRITON * SCALE, {
      fill: colors.tritonFill,
      "fill-opacity": ".55",
      stroke: colors.accent,
      "stroke-width": 1.2,
      "stroke-dasharray": "3 3"
    });
    text(contactLabels, tritonMarker[0] + 9, tritonMarker[1] + 6, "t", {
      class: "svg-nucleus",
      "text-anchor": "middle"
    });
    circle(contactGeometry, outgoingStart[0], outgoingStart[1], R_ALPHA * SCALE, {
      fill: colors.alphaFill,
      "fill-opacity": ".55",
      stroke: colors.cyan,
      "stroke-width": 1.5
    });
    text(contactLabels, outgoingStart[0] - 13, outgoingStart[1] - 10, "α", {
      class: "svg-nucleus",
      "text-anchor": "middle"
    });
  }
  circle(contactGeometry, outgoingStart[0], outgoingStart[1], 4, { fill: colors.nodeCore, stroke: colors.cyan, "stroke-width": 1.5 });
  const cAlphaLabelX = outgoingStart[0] + 74;
  const cAlphaLabelY = sign < 0
    ? Math.max(TARGET_Y + 106, outgoingStart[1]) : Math.min(TARGET_Y - 100, outgoingStart[1]);
  line(contactGeometry, outgoingStart[0] + 5, outgoingStart[1], cAlphaLabelX - 6, cAlphaLabelY - 5, {
    stroke: colors.cyan,
    "stroke-width": 1,
    "stroke-dasharray": "2 3"
  });
  text(contactLabels, cAlphaLabelX, cAlphaLabelY, "C(α)", { class: "svg-callout", fill: colors.cyan });
  const cLiLabelX = clusterCenterX - 92;
  const cLiLabelY = Math.max(34 - offset, clusterCenterY - 75);
  line(contactGeometry, clusterCenterX - 3, clusterCenterY - 3, cLiLabelX + 6, cLiLabelY + 5, {
    stroke: colors.axis,
    "stroke-width": 1,
    "stroke-dasharray": "2 3"
  });
  text(contactLabels, cLiLabelX, cLiLabelY, "C(⁷Li)", { class: "svg-callout", "text-anchor": "end" });
  const cTritonLabelX = tritonMarker[0] - 103;
  const cTritonLabelY = Math.min(456 - offset, clusterCenterY + 78);
  line(transferGeometry, tritonMarker[0] - 3, tritonMarker[1] + 3, cTritonLabelX + 6, cTritonLabelY - 4, {
    stroke: colors.accent,
    "stroke-width": 1,
    "stroke-dasharray": "2 3"
  });
  text(transferLabels, cTritonLabelX, cTritonLabelY, "C(t)", { class: "svg-callout", fill: colors.accent, "text-anchor": "end" });

  const inset = document.querySelector("#diagram-inset");
  inset.replaceChildren();
  const origin = 104;
  const insetDiX = origin + state.di * 20;
  const insetDfX = origin + state.df * 20;
  const insetY = 590;
  append(inset, "rect", { x: 42, y: 495, width: 654, height: 226, rx: 8, fill: colors.panel, stroke: colors.panelLine });
  text(inset, 70, 533, "沿两核中心连线的质心位置", { class: "svg-callout" });
  line(inset, origin, insetY, 664, insetY, { stroke: colors.axis, "stroke-dasharray": "4 5" });
  for (const [position, name, color, vertical] of [
    [origin, "靶心", colors.muted, -16],
    [insetDiX, "C(⁷Li)", colors.accent, -16],
    [insetDfX, "C(α)", colors.cyan, 20]
  ]) {
    circle(inset, position, insetY, 5, { fill: color });
    text(inset, position, insetY + vertical, name, { class: "svg-small", "text-anchor": "middle" });
  }
  line(inset, origin, insetY + 36, insetDiX, insetY + 36, { stroke: colors.accent, "stroke-width": 1.5 });
  for (const position of [origin, insetDiX]) {
    line(inset, position, insetY + 31, position, insetY + 41, { stroke: colors.accent });
  }
  if (state.d !== 0) {
    line(inset, insetDiX, insetY + 57, insetDfX, insetY + 57, {
      stroke: colors.accent, "stroke-width": 2, "marker-end": "url(#arrow-amber)",
      opacity: isStatic ? "1" : ".35"
    });
  }
  text(inset, 70, 692, `入射 ${state.di.toFixed(2)} fm`, { class: "svg-small" });
  text(inset, 280, 692, `出射 ${state.df.toFixed(2)} fm`, { class: "svg-small" });
  text(inset, 488, 692, `d = ${state.d.toFixed(2)} fm`, { class: "svg-callout" });
  text(inset, 750, 533, "轨道图例", { class: "svg-callout" });
  for (const [height, name, color, pattern] of [
    [575, "入射 ⁷Li 轨道", colors.accent, "none"],
    [619, "出射 α 轨道", colors.cyan, "none"],
    [663, "中心连线与辅助线", colors.axis, "4 5"]
  ]) {
    line(inset, 750, height, 800, height, { stroke: color, "stroke-width": 2, "stroke-dasharray": pattern });
    text(inset, 816, height + 6, name, { class: "svg-small" });
  }

  return {
    offset,
    colors,
    incomingTrack: makeTrack(trimIncomingTrack(incomingScreen)),
    outgoingTrack: makeTrack(trimVisibleTrack(outgoingScreen, offset)),
    perihelionScreen,
    outgoingStart,
    tritonStart: tritonMarker,
    targetSurface: [targetSurfaceX, targetSurfaceY],
    dValue: state.d,
    insetBand: { startX: insetDiX, endX: insetDfX, y: insetY + 57 },
    contactLayers: [contactGeometry, contactLabels],
    transferLayers: [transferGeometry, transferLabels]
  };
}

export function renderImpactCurve(svg) {
  const width = 900;
  const height = 300;
  const left = 68;
  const right = 24;
  const top = 26;
  const bottom = 46;
  const bMin = -18;
  const bMax = 18;
  const diMin = 8;
  const diMax = 25;
  const xFor = (b) => left + (b - bMin) / (bMax - bMin) * (width - left - right);
  const yFor = (di) => height - bottom - (di - diMin) / (diMax - diMin) * (height - top - bottom);
  svg.replaceChildren();

  for (const di of [8, 12, 16, 20, 24]) {
    append(svg, "line", {
      x1: left, y1: yFor(di), x2: width - right, y2: yFor(di),
      class: "chart-grid"
    });
    text(svg, left - 12, yFor(di) + 4, String(di), { class: "chart-tick", "text-anchor": "end" });
  }
  for (const b of [-18, -9, 0, 9, 18]) {
    append(svg, "line", {
      x1: xFor(b), y1: top, x2: xFor(b), y2: height - bottom,
      class: "chart-grid"
    });
    text(svg, xFor(b), height - bottom + 20, String(b), { class: "chart-tick", "text-anchor": "middle" });
  }
  append(svg, "line", { x1: left, y1: height - bottom, x2: width - right, y2: height - bottom, class: "chart-axis" });
  append(svg, "line", { x1: left, y1: top, x2: left, y2: height - bottom, class: "chart-axis" });
  text(svg, width - right, height - 12, "碰撞参数 b (fm)", { class: "chart-label", "text-anchor": "end" });
  text(svg, left - 8, top - 8, "Dᵢ (fm)", { class: "chart-label", "text-anchor": "start" });

  const points = [];
  for (let b = bMin; b <= bMax + 0.01; b += 0.25) {
    points.push([xFor(b), yFor(deriveGeometry(b, 1.2).di)]);
  }
  append(svg, "path", { d: pathFromPoints(points), class: "chart-curve" });

  for (const [b, label, anchor] of [[-10, "b = −10", "middle"], [0, "b = 0", "middle"], [8, "b = 8", "middle"], [18, "b = 18", "end"]]) {
    const di = deriveGeometry(b, 1.2).di;
    const x = xFor(b);
    const y = yFor(di);
    append(svg, "line", { x1: x, y1: y, x2: x, y2: height - bottom, class: "chart-guide" });
    append(svg, "circle", { cx: x, cy: y, r: 4.5, class: "chart-mark" });
    text(svg, x, y - 12, label, { class: "chart-value", "text-anchor": anchor });
  }
  text(svg, left + 8, height - 12, "b 与 Dᵢ 一一对应；曲线左右对称", { class: "chart-label" });
}

