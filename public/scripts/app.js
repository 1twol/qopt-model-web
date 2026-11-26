import { deriveGeometry } from "./physics.js?v=20261126c";
import { renderImpactCurve, renderReactionAnimation, renderReactionDiagram } from "./diagram.js?v=20261126c";

const bInput = document.querySelector("#impact-parameter");
const dInput = document.querySelector("#recoil-distance");
const resetButton = document.querySelector("#reset-parameters");
const animationToggle = document.querySelector("#animation-toggle");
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
let animationProgress = reduceMotion.matches ? 0.76 : 0.04;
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
    renderReactionAnimation(currentDiagramFrame, animationProgress);
  }
}

function animationTick(timestamp) {
  if (!animationPlaying || !animationVisible) return;
  if (!lastAnimationTime) lastAnimationTime = timestamp;
  const elapsed = Math.min(timestamp - lastAnimationTime, 64);
  lastAnimationTime = timestamp;
  animationProgress = (animationProgress + elapsed / CYCLE_MS) % 1;
  renderCurrentAnimation();
  animationRequest = requestAnimationFrame(animationTick);
}

function scheduleAnimation() {
  cancelAnimationFrame(animationRequest);
  lastAnimationTime = 0;
  if (currentMode === "animation" && animationPlaying && animationVisible) {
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
  renderCurrentAnimation();
  updateAnimationControl();
}

function update() {
  const state = deriveGeometry(Number(bInput.value), Number(dInput.value));
  document.querySelector("#b-value").innerHTML = `${format(state.b, 1)} <span>fm</span>`;
  document.querySelector("#d-value").innerHTML = `${format(state.d, 1)} <span>fm</span>`;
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

bInput.addEventListener("input", update);
dInput.addEventListener("input", update);
resetButton.addEventListener("click", () => {
  bInput.value = DEFAULT_B;
  dInput.value = DEFAULT_D;
  update();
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
      animationToggle.hidden = true;
      updateAnimationControl();
    } else {
      animationToggle.hidden = false;
      animationProgress = reduceMotion.matches ? 0.76 : 0.04;
      animationPlaying = !reduceMotion.matches;
      updateAnimationControl();
    }

    update();
    if (currentMode === "animation") scheduleAnimation();
  });
});

reduceMotion.addEventListener("change", (event) => {
  if (event.matches && currentMode === "animation") {
    animationProgress = 0.76;
    pauseAnimation();
    renderCurrentAnimation();
  }
});

document.addEventListener("visibilitychange", () => {
  lastAnimationTime = 0;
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

window.addEventListener("pageshow", resetDefaults);

