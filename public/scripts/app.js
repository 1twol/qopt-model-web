import { deriveGeometry } from "./physics.js?v=research1-0";
import { TRANSFER_TIME, renderImpactCurve, renderReactionAnimation, renderReactionDiagram } from "./diagram.js?v=research1-0";

const bInput = document.querySelector("#impact-parameter");
const dInput = document.querySelector("#recoil-distance");
const resetButton = document.querySelector("#reset-parameters");
const animationToggle = document.querySelector("#animation-toggle");
const timeline = document.querySelector("#timeline");
const speed = document.querySelector("#speed");
const playback = document.querySelector(".playback");
const animationIcon = animationToggle.querySelector(".animation-toggle-icon");
const animationLabel = animationToggle.querySelector(".animation-toggle-label");
const animationLayer = document.querySelector("#diagram-animation");
const modeButtons = document.querySelectorAll("[data-diagram-mode]");
const diagramViewport = document.querySelector(".diagram-frame");
const impactCards = document.querySelectorAll("[data-impact]");
const DEFAULT_B = "8";
const DEFAULT_D = "1.2";
const CYCLE_MS = 11000;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const format = (value, digits = 2) => Number(value).toFixed(digits);
let currentDiagramFrame = null;
let currentMode = "animation";
let animationProgress = reduceMotion.matches ? TRANSFER_TIME : 0.04;
let animationPlaying = !reduceMotion.matches;
let animationVisible = false;
let animationRequest = 0;
let lastAnimationTime = 0;

function updateAnimationControl() {
  animationToggle.classList.toggle("is-paused", !animationPlaying);
  animationToggle.setAttribute("aria-label", animationPlaying ? "暂停动画" : "播放动画");
  animationIcon.textContent = animationPlaying ? "❚❚" : "▶";
  animationLabel.textContent = animationPlaying ? "暂停" : "播放";
}

function renderCurrentAnimation() {
  if (currentMode === "animation" && currentDiagramFrame) {
    const phase = renderReactionAnimation(currentDiagramFrame, animationProgress);
    timeline.value = Math.round(animationProgress * 1000);
    timeline.setAttribute("aria-valuetext", phase + " " + Math.round(animationProgress * 100) + "%");
  }
}

function animationTick(timestamp) {
  if (!animationPlaying || !animationVisible) return;
  if (!lastAnimationTime) lastAnimationTime = timestamp;
  const elapsed = Math.min(timestamp - lastAnimationTime, 64);
  lastAnimationTime = timestamp;
  animationProgress = (animationProgress + elapsed * Number(speed.value) / CYCLE_MS) % 1;
  renderCurrentAnimation();
  animationRequest = requestAnimationFrame(animationTick);
}

function scheduleAnimation() {
  cancelAnimationFrame(animationRequest);
  lastAnimationTime = 0;
  if (currentMode === "animation" && animationPlaying && animationVisible && !document.hidden) {
    animationRequest = requestAnimationFrame(animationTick);
  }
}

function playAnimation() {
  if (currentMode !== "animation" || animationPlaying) return;
  animationPlaying = true;
  updateAnimationControl();
  scheduleAnimation();
}

function pauseAnimation() {
  if (!animationPlaying) return;
  animationPlaying = false;
  lastAnimationTime = 0;
  cancelAnimationFrame(animationRequest);
  updateAnimationControl();
}

function update() {
  const state = deriveGeometry(Number(bInput.value), Number(dInput.value));
  document.querySelector("#b-value").firstChild.nodeValue = `${format(state.b, 1)} `;
  document.querySelector("#d-value").firstChild.nodeValue = `${format(state.d, 1)} `;
  const longest = Math.max(state.di, state.df);
  document.querySelector(".distance-bar-in b").style.transform = `scaleX(${state.di / longest})`;
  document.querySelector(".distance-bar-out b").style.transform = `scaleX(${state.df / longest})`;
  document.querySelector("#distance-difference").textContent = `= ${format(state.d)} fm`;
  document.querySelector("#di-value").textContent = `${format(state.di)} fm`;
  document.querySelector("#df-value").textContent = `${format(state.df)} fm`;
  document.querySelector("#q-value").textContent = `${format(state.qOpt)} MeV`;
  document.querySelector("#alpha-energy-value").textContent = `${format(state.alphaEnergy)} MeV`;
  document.querySelector("#comparison-zero").textContent = `${format(state.referenceAlphaEnergy)} MeV`;
  document.querySelector("#comparison-current").textContent = `${format(state.alphaEnergy)} MeV`;
  document.querySelector("#q-value").title = `模型 Qopt = ${state.qOpt.toFixed(6)} MeV`;

  bInput.setAttribute("aria-valuetext", `${format(state.b, 1)} 飞米`);
  dInput.setAttribute("aria-valuetext", `${format(state.d, 1)} 飞米`);
  impactCards.forEach((card) => {
    const selected = Math.abs(Number(card.dataset.impact) - state.b) < 0.001;
    card.classList.toggle("is-selected", selected);
    card.setAttribute("aria-pressed", String(selected));
  });

  currentDiagramFrame = renderReactionDiagram(state, currentMode);
  if (currentMode === "animation") {
    renderCurrentAnimation();
  } else {
    animationLayer.replaceChildren();
  }
}

let pendingUpdate = 0;
function queueUpdate() {
  if (pendingUpdate) return;
  pendingUpdate = requestAnimationFrame(() => {
    pendingUpdate = 0;
    update();
  });
}

bInput.addEventListener("input", queueUpdate);
dInput.addEventListener("input", queueUpdate);
resetButton.addEventListener("click", resetDefaults);

function seek(progress) {
  animationProgress = progress;
  pauseAnimation();
  renderCurrentAnimation();
}

timeline.addEventListener("input", () => seek(Number(timeline.value) / 1000));
document.querySelector(".jump-transfer").addEventListener("click", () => seek(TRANSFER_TIME));
const zoom = document.querySelector(".zoom-toggle");
zoom.addEventListener("click", () => {
  const expanded = diagramViewport.classList.toggle("is-zoomed");
  zoom.setAttribute("aria-pressed", String(expanded));
  zoom.textContent = expanded ? "全图" : "放大";
  diagramViewport.scrollLeft = expanded ? diagramViewport.scrollWidth * 0.6 - diagramViewport.clientWidth / 2 : 0;
});

animationToggle.addEventListener("click", () => {
  if (animationPlaying) {
    pauseAnimation();
  } else {
    playAnimation();
  }
});
modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const nextMode = button.dataset.diagramMode;
    if (nextMode === currentMode) return;
    currentMode = nextMode;
    modeButtons.forEach((item) => {
      const selected = item.dataset.diagramMode === currentMode;
      item.classList.toggle("is-selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });

    if (currentMode === "static") {
      animationPlaying = false;
      cancelAnimationFrame(animationRequest);
      lastAnimationTime = 0;
      playback.hidden = true;
      updateAnimationControl();
    } else {
      playback.hidden = false;
      animationProgress = reduceMotion.matches ? TRANSFER_TIME : 0.04;
      animationPlaying = !reduceMotion.matches;
      updateAnimationControl();
    }

    update();
    if (currentMode === "animation") scheduleAnimation();
  });
});

reduceMotion.addEventListener("change", (event) => {
  if (event.matches && currentMode === "animation") {
    animationProgress = TRANSFER_TIME;
    pauseAnimation();
    renderCurrentAnimation();
  }
});

document.addEventListener("visibilitychange", scheduleAnimation);
document.addEventListener("themechange", () => {
  renderImpactCurve(document.querySelector("#impact-curve"));
  update();
});

impactCards.forEach((card) => {
  card.addEventListener("click", () => {
    bInput.value = card.dataset.impact;
    update();
  });
});

function resetDefaults() {
  bInput.value = DEFAULT_B;
  dInput.value = DEFAULT_D;
  update();
}

renderImpactCurve(document.querySelector("#impact-curve"));
resetDefaults();
updateAnimationControl();

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    animationVisible = entry.isIntersecting;
    if (animationVisible) {
      scheduleAnimation();
    } else {
      cancelAnimationFrame(animationRequest);
      lastAnimationTime = 0;
    }
  }, { threshold: 0.35 });
  observer.observe(diagramViewport);
} else {
  animationVisible = true;
  scheduleAnimation();
}

window.addEventListener("pageshow", event => {
  if (event.persisted) update();
});

