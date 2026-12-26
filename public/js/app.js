// Entry point: wires the data file, the store and every section together.

import { createStore } from "./storage.js";
import { renderStaticMath } from "./utils.js";
import { initHero } from "./hero.js";
import { initLibrary } from "./library.js";
import { initViewer } from "./viewer.js";
import { initManager } from "./manager.js";
import { initSqrt2 } from "./sqrt2.js";
import { SAMPLES } from "./samples.js";

const library = window.IRRATIONAL_LIBRARY;
if (!library) document.querySelector("#data-error").hidden = false;

const branches = (Array.isArray(library?.branches) ? library.branches : [])
  // Data files exported by earlier versions call the English name "en".
  .map((branch) => ({ ...branch, name: branch.name || branch.en || branch.id, note: branch.note || "" }));
// The creator can hide editing on the published site and still open it with ?manage
const canManage = library?.site?.showManager !== false || new URLSearchParams(location.search).has("manage");
const store = createStore(library);

// Untouched Bangla samples saved by an earlier version become the current ones.
const oldSamples = SAMPLES.filter((sample) => {
  const saved = store.get(sample.id);
  return saved && /[\u0980-\u09FF]/.test(saved.title) && saved.source === sample.source && saved.date === sample.date;
});
if (oldSamples.length) store.addSamples(oldSamples);

renderStaticMath();

const manager = initManager({ store, branches });
const viewer = initViewer({ store, branches, canManage, onEdit: (editId) => manager.open({ editId }) });
initLibrary({
  store,
  branches,
  canManage,
  onOpen: (id) => viewer.open(id),
  onAdd: (options) => manager.open(options),
  onSamples: () => manager.addSamples(),
});
initSqrt2();
initHero();

document.querySelectorAll("[data-manager]").forEach((button) => {
  button.hidden = !canManage;
  button.addEventListener("click", () => manager.open({ panel: button.dataset.manager || "list" }));
});

const menuButton = document.querySelector("#menu-toggle");
const nav = document.querySelector("#site-nav");
const setMenu = (open) => {
  menuButton.setAttribute("aria-expanded", open);
  nav.classList.toggle("is-open", open);
};
menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
nav.addEventListener("click", (event) => {
  if (event.target.closest("a, button")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("is-open")) {
    setMenu(false);
    menuButton.focus();
  }
});
