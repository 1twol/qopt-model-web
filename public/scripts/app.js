import { deriveGeometry } from "./physics.js?v=20261123i";
import { renderImpactCurve, renderReactionDiagram } from "./diagram.js?v=20261123i";

const bInput = document.querySelector("#impact-parameter");
const dInput = document.querySelector("#recoil-distance");
const resetButton = document.querySelector("#reset-parameters");
const impactCards = document.querySelectorAll("[data-impact]");
const DEFAULT_B = "8";
const DEFAULT_D = "1.2";

const format = (value, digits = 2) => Number(value).toFixed(digits);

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

  renderReactionDiagram(state);
}

bInput.addEventListener("input", update);
dInput.addEventListener("input", update);
resetButton.addEventListener("click", () => {
  bInput.value = DEFAULT_B;
  dInput.value = DEFAULT_D;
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
window.addEventListener("pageshow", resetDefaults);

