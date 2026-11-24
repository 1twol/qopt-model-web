import { deriveGeometry, nuclearRadius } from "./physics.js";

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

function pathFromPoints(points) {
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
}

function orbit({ b, k, energy }) {
  const startRadius = 60;
  const speed = Math.sqrt(2 * (energy - k / startRadius) / MU);
  let x = -startRadius;
  let y = -b;
  let vx = speed;
  let vy = 0;
  let time = 0;
  const points = [];
  let minimumRadius = Infinity;
  let minimumIndex = 0;
  let passedMinimum = false;
  let steps = 0;

  while (time < 3400) {
    const radius = Math.hypot(x, y);
    const isMinimum = radius < minimumRadius;
    if (isMinimum) {
      minimumRadius = radius;
    }
    if (steps % 3 === 0 || isMinimum) {
      points.push([x, y]);
    }
    if (isMinimum) minimumIndex = points.length - 1;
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

    if (minimumRadius < 30 && (x > -56 || (passedMinimum && x < -54))) {
      if (x > -55) passedMinimum = true;
      if (passedMinimum && (x > 92 || (x < -54 && time > 80))) break;
    }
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

function pathAtTrack(track, progress) {
  if (!track || track.points.length < 2) return "";
  const targetDistance = clamp01(progress) * track.total;
  const points = [track.points[0]];

  for (let index = 1; index < track.points.length; index += 1) {
    if (track.distances[index] < targetDistance) {
      points.push(track.points[index]);
      continue;
    }

    points.push(pointAtTrack(track, progress));
    break;
  }

  return pathFromPoints(points);
}

function smoothstep(start, end, value) {
  const t = clamp01((value - start) / (end - start || 1));
  return t * t * (3 - 2 * t);
}

function trimVisibleTrack(points) {
  const visible = [];

  for (const point of points) {
    if (point[0] < -30 || point[0] > 1130 || point[1] < -30 || point[1] > 790) break;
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

function drawStaticLithiumCluster(geometry, labels, centerX, centerY) {
  const alphaRadius = R_ALPHA * SCALE;
  const tritonRadius = R_TRITON * SCALE;
  const centers = lithiumClusterCenters(centerX, centerY, 0);

  circle(geometry, centers.envelope[0], centers.envelope[1], centers.separation, {
    fill: "#17323f",
    "fill-opacity": ".92",
    stroke: "#7bc4d5",
    "stroke-width": 1.4
  });
  circle(geometry, centers.alpha[0], centers.alpha[1], alphaRadius, {
    fill: "#244451",
    stroke: "#7bc4d5",
    "stroke-width": 1.2
  });
  circle(geometry, centers.triton[0], centers.triton[1], tritonRadius, {
    fill: "#504330",
    stroke: "#e4b66a",
    "stroke-width": 1.2
  });
  text(labels, centers.alpha[0], centers.alpha[1] + 5, "α", { class: "svg-nucleus", "text-anchor": "middle" });
  text(labels, centers.triton[0], centers.triton[1] + 5, "t", { class: "svg-nucleus", "text-anchor": "middle" });
}

function drawBoundLithium(parent, centerX, centerY, opacity, showLabel = true) {
  circle(parent, centerX, centerY, R_LI_CLUSTER * SCALE, {
    fill: "#17323f",
    "fill-opacity": ".9",
    stroke: "#7bc4d5",
    "stroke-width": 1.4,
    opacity: opacity.toFixed(3)
  });
  if (showLabel) {
    text(parent, centerX, centerY + 6, "⁷Li", {
      class: "svg-key",
      "text-anchor": "middle",
      opacity: opacity.toFixed(3)
    });
  }
}

const APPROACH_END = 0.46;
const SPLIT_END = 0.54;
const ABSORB_END = 0.66;
const OUTGOING_START = 0.64;
const OUTGOING_END = 0.94;

function drawAlphaActor(parent, x, y, opacity) {
  circle(parent, x, y, R_ALPHA * SCALE, {
    fill: "#244451",
    "fill-opacity": ".55",
    stroke: "#7bc4d5",
    "stroke-width": 1.5,
    opacity: opacity.toFixed(3)
  });
  text(parent, x, y + 5, "α", {
    class: "svg-nucleus",
    "text-anchor": "middle",
    opacity: opacity.toFixed(3)
  });
}

function drawTritonActor(parent, x, y, opacity, scale = 1) {
  const radius = R_TRITON * SCALE * scale;
  circle(parent, x, y, radius, {
    fill: "#504330",
    "fill-opacity": ".78",
    stroke: "#e4b66a",
    "stroke-width": 1.4,
    opacity: opacity.toFixed(3)
  });
  text(parent, x, y + 5, "t", {
    class: "svg-nucleus",
    "text-anchor": "middle",
    opacity: opacity.toFixed(3)
  });
}

function animationStage(progress) {
  if (progress < APPROACH_END) return "接近";
  if (progress < ABSORB_END) return "转移";
  return "出射";
}

export function renderReactionAnimation(frame, progress) {
  const layer = document.querySelector("#diagram-animation");
  if (!layer) return;

  const p = clamp01(progress);
  layer.replaceChildren();
  layer.dataset.progress = p.toFixed(3);
  if (!frame) return;

  const phase = animationStage(p);
  text(layer, 1055, 38, `阶段 · ${phase}`, {
    class: "svg-callout",
    fill: "#e4b66a",
    "text-anchor": "end"
  });

  const contactOpacity = 0.12 + 0.88 * smoothstep(0.38, 0.58, p);
  for (const contactLayer of frame.contactLayers) {
    contactLayer.setAttribute("opacity", contactOpacity.toFixed(3));
  }
  const transferOpacity = contactOpacity * (1 - smoothstep(0.6, ABSORB_END, p));
  for (const transferLayer of frame.transferLayers) {
    transferLayer.setAttribute("opacity", transferOpacity.toFixed(3));
  }
  if (p >= OUTGOING_START) {
    const distanceFocus = smoothstep(OUTGOING_START, 0.74, p);
    const opened = smoothstep(OUTGOING_START, 0.78, p);
    const currentX = frame.insetBand.startX + (frame.insetBand.endX - frame.insetBand.startX) * opened;
    line(layer, frame.insetBand.startX, frame.insetBand.y, currentX, frame.insetBand.y, {
      stroke: "#e4b66a",
      "stroke-width": 3,
      "stroke-linecap": "round",
      "marker-end": "url(#arrow-amber)",
      opacity: (distanceFocus * 0.95).toFixed(3)
    });
    circle(layer, frame.insetBand.startX, frame.insetBand.y, 5, {
      fill: "none",
      stroke: "#e4b66a",
      "stroke-width": 1.5,
      opacity: (distanceFocus * 0.8).toFixed(3)
    });
    circle(layer, currentX, frame.insetBand.y, 7, {
      fill: "none",
      stroke: "#e4b66a",
      "stroke-width": 1.5,
      opacity: (distanceFocus * 0.8).toFixed(3)
    });
  }

  const approachProgress = p < APPROACH_END ? Math.pow(p / APPROACH_END, 1.22) : 1;
  if (approachProgress > 0) {
    append(layer, "path", {
      d: pathAtTrack(frame.incomingTrack, approachProgress),
      fill: "none",
      stroke: "#e4b66a",
      "stroke-width": 2.2,
      "stroke-linecap": "round",
      opacity: ".85"
    });
  }

  if (p < SPLIT_END + 0.01) {
    const [x, y] = p < APPROACH_END
      ? pointAtTrack(frame.incomingTrack, approachProgress)
      : frame.perihelionScreen;
    const fadeOut = 1 - smoothstep(APPROACH_END, SPLIT_END, p);
    const opacity = Math.max(0, fadeOut);
    const movingCluster = append(layer, "g", { opacity: opacity.toFixed(3) });

    circle(movingCluster, x, y, R_LI_CLUSTER * SCALE + 6, {
      fill: "none",
      stroke: "#7bc4d5",
      "stroke-width": 1,
      opacity: ".2"
    });
    drawBoundLithium(movingCluster, x, y, opacity, p < APPROACH_END);
  }

  if (p >= APPROACH_END - 0.01) {
    const split = smoothstep(APPROACH_END, SPLIT_END, p);
    const [alphaStartX, alphaStartY] = frame.alphaStart;
    const [tritonStartX, tritonStartY] = frame.tritonStart;
    const outgoingStartX = frame.outgoingStart[0];
    const outgoingStartY = frame.outgoingStart[1];
    const alphaHandoff = smoothstep(APPROACH_END, SPLIT_END, p);
    let alphaX = alphaStartX + (outgoingStartX - alphaStartX) * alphaHandoff;
    let alphaY = alphaStartY + (outgoingStartY - alphaStartY) * alphaHandoff;
    const outgoing = clamp01((p - OUTGOING_START) / (OUTGOING_END - OUTGOING_START));
    const outgoingTravel = 1 - Math.pow(1 - outgoing, 1.18);

    if (p >= OUTGOING_START) {
      [alphaX, alphaY] = pointAtTrack(frame.outgoingTrack, outgoingTravel);
      append(layer, "path", {
        d: pathAtTrack(frame.outgoingTrack, outgoingTravel),
        fill: "none",
        stroke: "#7bc4d5",
        "stroke-width": 2.2,
        "stroke-linecap": "round",
        opacity: ".8"
      });
    }

    const alphaOpacity = split * (1 - smoothstep(0.9, 0.97, p));
    if (alphaOpacity > 0) drawAlphaActor(layer, alphaX, alphaY, alphaOpacity);

    const tritonProgress = smoothstep(SPLIT_END, ABSORB_END, p);
    const tritonX = tritonStartX + (frame.targetSurface[0] - tritonStartX) * tritonProgress;
    const tritonY = tritonStartY + (frame.targetSurface[1] - tritonStartY) * tritonProgress;
    const tritonOpacity = split * (1 - smoothstep(0.62, ABSORB_END, p));
    const tritonScale = 1 - 0.62 * smoothstep(0.58, ABSORB_END, p);
    if (tritonOpacity > 0) drawTritonActor(layer, tritonX, tritonY, tritonOpacity, tritonScale);
  }

  const absorbed = p >= ABSORB_END;
  const targetLabel = absorbed ? "²¹²Po*" : "²⁰⁹Bi";
  const targetSubLabel = absorbed ? "剩余核 · 激发" : "靶核";
  const targetLabelAttributes = {
    class: "svg-key",
    "text-anchor": "middle"
  };
  if (absorbed) targetLabelAttributes.fill = "#e4b66a";
  text(layer, TARGET_X, TARGET_Y - 8, targetLabel, targetLabelAttributes);
  text(layer, TARGET_X, TARGET_Y + 23, targetSubLabel, {
    class: "svg-small",
    "text-anchor": "middle"
  });

  if (absorbed) {
    const excitation = smoothstep(ABSORB_END, 0.78, p);
    circle(layer, TARGET_X, TARGET_Y, TARGET_RADIUS + 6 + 22 * excitation, {
      fill: "none",
      stroke: "#e4b66a",
      "stroke-width": 2,
      opacity: ((1 - excitation) * 0.75).toFixed(3)
    });
    text(layer, TARGET_X, TARGET_Y + TARGET_RADIUS + 29, "俘获 t → ²¹²Po*", {
      class: "svg-small",
      "text-anchor": "middle"
    });

    if (p < 0.82) {
      const recoilOpacity = 1 - smoothstep(0.7, 0.82, p);
      const directionX = frame.targetSurface[0] - frame.tritonStart[0];
      const directionY = frame.targetSurface[1] - frame.tritonStart[1];
      const length = Math.hypot(directionX, directionY) || 1;
      const unitX = directionX / length;
      const unitY = directionY / length;
      const startX = TARGET_X + unitX * (TARGET_RADIUS + 8);
      const startY = TARGET_Y + unitY * (TARGET_RADIUS + 8);
      line(layer, startX, startY, startX + unitX * 36, startY + unitY * 36, {
        stroke: "#e4b66a",
        "stroke-width": 1.6,
        "stroke-linecap": "round",
        "marker-end": "url(#arrow-amber)",
        opacity: recoilOpacity.toFixed(3)
      });
      text(layer, startX + unitX * 44, startY + unitY * 44 + 5, "反冲示意", {
        class: "svg-small",
        fill: "#e4b66a",
        opacity: recoilOpacity.toFixed(3)
      });
    }

    const distanceOpacity = smoothstep(ABSORB_END, 0.76, p);
    const [liX, liY] = frame.perihelionScreen;
    const [alphaX, alphaY] = frame.outgoingStart;
    const middleX = (liX + alphaX) / 2;
    const middleY = (liY + alphaY) / 2;
    const labelX = Math.max(liX, alphaX) + 16;
    const labelY = Math.max(liY, alphaY) + 38;

    circle(layer, liX, liY, 8, {
      fill: "none",
      stroke: "#dff7ff",
      "stroke-width": 1.4,
      opacity: (distanceOpacity * 0.8).toFixed(3)
    });
    circle(layer, alphaX, alphaY, 8, {
      fill: "none",
      stroke: "#7bc4d5",
      "stroke-width": 1.4,
      opacity: (distanceOpacity * 0.8).toFixed(3)
    });
    line(layer, liX, liY, alphaX, alphaY, {
      stroke: "#e4b66a",
      "stroke-width": 2.4,
      "stroke-linecap": "round",
      "marker-end": "url(#arrow-amber)",
      opacity: distanceOpacity.toFixed(3)
    });
    line(layer, middleX, middleY, labelX - 4, labelY - 4, {
      stroke: "#e4b66a",
      "stroke-width": 1,
      "stroke-dasharray": "2 3",
      opacity: (distanceOpacity * 0.7).toFixed(3)
    });
    text(layer, labelX, labelY, `d = ${frame.dValue.toFixed(2)} fm`, {
      class: "svg-callout",
      fill: "#e4b66a",
      opacity: distanceOpacity.toFixed(3)
    });
  }
}

export function renderReactionDiagram(state, mode = "animation") {
  const geometry = document.querySelector("#diagram-geometry");
  const labels = document.querySelector("#diagram-labels");
  const isStatic = mode === "static";
  geometry.replaceChildren();
  labels.replaceChildren();

  const sign = Math.sign(state.b);
  const asymptoteY = TARGET_Y - state.b * SCALE;
  const incomingOrbit = orbit({ b: state.b, k: K_IN, energy: E_IN });
  const incomingMinimum = incomingOrbit.points[incomingOrbit.minimumIndex];
  const incomingMinimumRadius = Math.hypot(incomingMinimum[0], incomingMinimum[1]);
  const incomingScale = state.di / incomingMinimumRadius;
  const incomingPoints = incomingOrbit.points
    .slice(0, incomingOrbit.minimumIndex + 1)
    .map(([x, y]) => [x * incomingScale, y * incomingScale]);
  const incomingScreen = mapPoints(incomingPoints, TARGET_X, TARGET_Y, SCALE);
  const perihelionScreen = incomingScreen[incomingScreen.length - 1];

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
    stroke: "#425766",
    "stroke-width": 1,
    "stroke-dasharray": "4 7"
  });
  text(labels, 973, TARGET_Y - 11, "束流轴", { class: "svg-small" });
  text(labels, 42, 38, "散射平面 · 质心系示意", { class: "svg-small" });

  line(geometry, 85, TARGET_Y, 85, asymptoteY, { stroke: "#e4b66a", "stroke-width": 1.4 });
  line(geometry, 80, TARGET_Y, 90, TARGET_Y, { stroke: "#e4b66a" });
  line(geometry, 80, asymptoteY, 90, asymptoteY, { stroke: "#e4b66a" });
  line(geometry, 85, asymptoteY, TARGET_X - 180, asymptoteY, {
    stroke: "#7f96a4",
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
    stroke: "#e4b66a",
    "stroke-width": isStatic ? 2.2 : 1.8,
    "stroke-linecap": "round",
    "marker-end": "url(#arrow-amber)",
    opacity: isStatic ? "1" : ".32"
  });
  append(geometry, "path", {
    d: pathFromPoints(outgoingScreen),
    fill: "none",
    stroke: "#7bc4d5",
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
    drawStaticLithiumCluster(geometry, labels, clusterPoint[0], clusterPoint[1]);
  }

  circle(geometry, TARGET_X, TARGET_Y, TARGET_RADIUS, {
    fill: "#203745",
    stroke: "#6c8999",
    "stroke-width": 1.4
  });
  if (isStatic) {
    text(labels, TARGET_X, TARGET_Y - 8, "²⁰⁹Bi", { class: "svg-key", "text-anchor": "middle" });
    text(labels, TARGET_X, TARGET_Y + 23, "靶核", { class: "svg-small", "text-anchor": "middle" });
    text(labels, TARGET_X, TARGET_Y + TARGET_RADIUS + 29, "俘获 t → ²¹²Po*", {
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
    stroke: "#7bc4d5",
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
  const splitAngle = Math.atan2(TARGET_Y - clusterCenterY, TARGET_X - clusterCenterX);
  const splitCenters = lithiumClusterCenters(clusterCenterX, clusterCenterY, splitAngle);
  const tritonMarker = isStatic ? [tritonCenterX, tritonCenterY] : splitCenters.triton;

  circle(transferGeometry, clusterCenterX, clusterCenterY, clusterEnvelopeRadius, {
    fill: "none",
    stroke: "#7bc4d5",
    "stroke-width": 1.2,
    "stroke-dasharray": "3 4"
  });
  circle(contactGeometry, clusterCenterX, clusterCenterY, 3, { fill: "#f1e7d4" });
  circle(transferGeometry, tritonMarker[0], tritonMarker[1], 2.5, { fill: "#e4b66a" });
  line(transferGeometry, tritonMarker[0], tritonMarker[1], targetSurfaceX, targetSurfaceY, {
    stroke: "#e4b66a",
    "stroke-width": 1.2,
    "stroke-dasharray": "3 5",
    "marker-end": "url(#arrow-amber)"
  });
  text(transferLabels, (perihelionScreen[0] + TARGET_X) / 2 - 22, (perihelionScreen[1] + TARGET_Y) / 2 - 8, "t 转移", {
    class: "svg-small",
    "text-anchor": "middle"
  });
  if (isStatic) {
    circle(contactGeometry, tritonMarker[0], tritonMarker[1], R_TRITON * SCALE, {
      fill: "#504330",
      "fill-opacity": ".55",
      stroke: "#e4b66a",
      "stroke-width": 1.2,
      "stroke-dasharray": "3 3"
    });
    text(contactLabels, tritonMarker[0] + 9, tritonMarker[1] + 6, "t", {
      class: "svg-nucleus",
      "text-anchor": "middle"
    });
    circle(contactGeometry, outgoingStart[0], outgoingStart[1], R_ALPHA * SCALE, {
      fill: "#244451",
      "fill-opacity": ".55",
      stroke: "#7bc4d5",
      "stroke-width": 1.5
    });
    text(contactLabels, outgoingStart[0] - 13, outgoingStart[1] - 10, "α", {
      class: "svg-nucleus",
      "text-anchor": "middle"
    });
  }
  circle(contactGeometry, outgoingStart[0], outgoingStart[1], 4, { fill: "#dff7ff", stroke: "#7bc4d5", "stroke-width": 1.5 });
  const cAlphaLabelX = outgoingStart[0] + 46;
  const cAlphaLabelY = outgoingStart[1] - 2;
  line(contactGeometry, outgoingStart[0] + 5, outgoingStart[1], cAlphaLabelX - 6, outgoingStart[1], {
    stroke: "#7bc4d5",
    "stroke-width": 1,
    "stroke-dasharray": "2 3"
  });
  text(contactLabels, cAlphaLabelX, cAlphaLabelY, "C(α)", { class: "svg-callout", fill: "#7bc4d5" });
  const cLiLabelX = clusterCenterX - 92;
  const cLiLabelY = clusterCenterY - 44;
  line(contactGeometry, clusterCenterX - 3, clusterCenterY - 3, cLiLabelX + 6, cLiLabelY + 5, {
    stroke: "#7f96a4",
    "stroke-width": 1,
    "stroke-dasharray": "2 3"
  });
  text(contactLabels, cLiLabelX, cLiLabelY, "C(⁷Li)", { class: "svg-callout", "text-anchor": "end" });
  const cTritonLabelX = tritonMarker[0] - 103;
  const cTritonLabelY = tritonMarker[1] + 58;
  line(transferGeometry, tritonMarker[0] - 3, tritonMarker[1] + 3, cTritonLabelX + 6, cTritonLabelY - 4, {
    stroke: "#e4b66a",
    "stroke-width": 1,
    "stroke-dasharray": "2 3"
  });
  text(transferLabels, cTritonLabelX, cTritonLabelY, "C(t)", { class: "svg-callout", fill: "#e4b66a", "text-anchor": "end" });

  append(geometry, "rect", {
    x: 42,
    y: 500,
    width: 654,
    height: 220,
    rx: 4,
    fill: "#0c1821",
    stroke: "#263946"
  });
  text(labels, 60, 515, "接触区放大 · 沿两核中心连线展开（方向旋正）", { class: "svg-small" });

  const insetTargetX = 122;
  const insetY = 595;
  const insetScale = 10;
  const insetDiX = insetTargetX + state.di * insetScale;
  const insetDfX = insetTargetX + state.df * insetScale;
  line(geometry, insetTargetX, insetY, insetDfX + 22, insetY, {
    stroke: "#425766",
    "stroke-width": 1,
    "stroke-dasharray": "3 5"
  });
  line(geometry, insetTargetX, insetY, insetDfX, insetY, {
    stroke: "#7bc4d5",
    "stroke-width": 1,
    "stroke-dasharray": "2 4",
    opacity: ".7"
  });
  circle(geometry, insetTargetX, insetY, R_BI * insetScale, { fill: "#203745", stroke: "#6c8999" });
  text(labels, insetTargetX, insetY + 4, "Bi", { class: "mini-svg-label", "text-anchor": "middle" });
  circle(geometry, insetTargetX, insetY, 2.5, { fill: "#e4b66a" });
  circle(geometry, insetDiX, insetY, 5, { fill: "#e4b66a" });
  circle(geometry, insetDfX, insetY, 5, { fill: "#7bc4d5" });
  text(labels, insetDiX - 8, insetY - 15, "C(⁷Li)", { class: "svg-small", "text-anchor": "end" });
  text(labels, insetDfX + 8, insetY + 28, "C(α)", { class: "svg-small" });

  line(geometry, insetTargetX, insetY + 28, insetDiX, insetY + 28, { stroke: "#e4b66a", "stroke-width": 1.4 });
  line(geometry, insetTargetX, insetY + 22, insetTargetX, insetY + 34, { stroke: "#e4b66a" });
  line(geometry, insetDiX, insetY + 22, insetDiX, insetY + 34, { stroke: "#e4b66a" });
  text(labels, (insetTargetX + insetDiX) / 2, insetY + 47, `Dᵢ = ${state.di.toFixed(2)} fm`, {
    class: "svg-small",
    "text-anchor": "middle"
  });

  line(geometry, insetDiX, insetY + 57, insetDfX, insetY + 57, {
    stroke: "#e4b66a",
    "stroke-width": 2.4,
    "marker-end": "url(#arrow-amber)",
    opacity: isStatic ? "1" : ".35"
  });
  line(geometry, insetDiX, insetY + 51, insetDiX, insetY + 63, { stroke: "#e4b66a" });
  text(labels, (insetDiX + insetDfX) / 2, insetY + 73, `d = ${state.d.toFixed(2)} fm`, {
    class: "svg-small",
    "text-anchor": "middle"
  });
  text(labels, insetTargetX, insetY + 99, `D_f = D_i + d = ${state.df.toFixed(2)} fm`, { class: "svg-small" });
  text(labels, insetTargetX + 208, insetY + 99, "d = C(⁷Li) → C(α)", { class: "svg-small", fill: "#e4b66a" });

  line(geometry, 720, 561, 756, 561, { stroke: "#e4b66a", "stroke-width": 2 });
  text(labels, 767, 565, "入射 ⁷Li 轨道", { class: "svg-small" });
  line(geometry, 720, 591, 756, 591, { stroke: "#7bc4d5", "stroke-width": 2 });
  text(labels, 767, 595, "出射 α 轨道", { class: "svg-small" });
  line(geometry, 720, 621, 756, 621, { stroke: "#7f96a4", "stroke-width": 1, "stroke-dasharray": "4 5" });
  text(labels, 767, 625, "中心连线 / 辅助线", { class: "svg-small" });

  const dLabel = `d = ${state.d.toFixed(2)} fm`;
  text(labels, 720, 535, `Dᵢ = ${state.di.toFixed(2)} fm · D_f = ${state.df.toFixed(2)} fm`, { class: "svg-small" });
  text(labels, 720, 656, dLabel, { class: "svg-small", fill: "#e4b66a" });

  return {
    incomingTrack: makeTrack(trimIncomingTrack(incomingScreen)),
    outgoingTrack: makeTrack(trimVisibleTrack(outgoingScreen)),
    perihelionScreen,
    outgoingStart,
    alphaStart: splitCenters.alpha,
    tritonStart: splitCenters.triton,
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

