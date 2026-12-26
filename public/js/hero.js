// Hero controls: which object is shown, which slope, and the running digits.

import { SLOPES } from "./curves.js";

const MOTION_KEY = "irrational.motion";

const CAPTIONS = {
  lorenz: "Two paths that start at almost the same point. Before long they go separate ways.",
  icosahedron: "Set three golden rectangles at right angles to each other and their 12 corners are the 12 vertices of an icosahedron.",
};

function captionFor(kind, slopeId) {
  if (kind !== "torus") return CAPTIONS[kind];
  const slope = SLOPES[slopeId];
  return slope.turns
    ? `Slope ${slope.label} is rational, so after ${slope.turns} turns the line meets its own start.`
    : `Slope ${slope.label} is irrational, so the line never returns to its start. Little by little it fills the whole torus densely.`;
}

function digitsFor(kind, slopeId) {
  if (kind === "lorenz") {
    return "<b>ẋ</b> = 10(y − x) <i></i> <b>ẏ</b> = x(28 − z) − y <i></i> <b>ż</b> = xy − (8/3)z";
  }
  const slope = SLOPES[kind === "icosahedron" ? "phi" : slopeId];
  const tail = slope.tail ? `<span class="repeat">${slope.tail}</span>` : "";
  return `<b>${slope.label}</b> = ${slope.integer}.${slope.digits}${tail}`;
}

function readMotion() {
  try {
    const saved = localStorage.getItem(MOTION_KEY);
    if (saved) return saved === "paused";
  } catch {
    /* storage blocked */
  }
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export async function initHero() {
  const hero = document.querySelector("#hero");
  const canvas = document.querySelector("#scene");
  const stage = document.querySelector("#stage");
  const caption = document.querySelector("#scene-caption");
  const digits = document.querySelector("#digits");
  const slopeRow = document.querySelector("#slope-row");
  const toggle = document.querySelector("#motion-toggle");
  let kind = "torus";
  let slopeId = "sqrt2";
  let paused = readMotion();
  let scene = null;

  function update() {
    caption.textContent = captionFor(kind, slopeId);
    digits.innerHTML = digitsFor(kind, slopeId);
    slopeRow.classList.toggle("is-hidden", kind !== "torus");
    hero.querySelectorAll("[data-kind]").forEach((button) => button.setAttribute("aria-pressed", button.dataset.kind === kind));
    hero.querySelectorAll("[data-slope]").forEach((button) => button.setAttribute("aria-pressed", button.dataset.slope === slopeId));
    scene?.show(kind, slopeId);
  }

  function updateMotion() {
    document.documentElement.classList.toggle("motion-off", paused);
    toggle.querySelector("span").textContent = paused ? "Play motion" : "Pause motion";
    scene?.setPaused(paused);
  }

  hero.addEventListener("click", (event) => {
    const button = event.target.closest("[data-kind], [data-slope]");
    if (!button) return;
    kind = button.dataset.kind || kind;
    slopeId = button.dataset.slope || slopeId;
    update();
  });
  toggle.addEventListener("click", () => {
    paused = !paused;
    try {
      localStorage.setItem(MOTION_KEY, paused ? "paused" : "running");
    } catch {
      /* the choice still applies to this visit */
    }
    updateMotion();
  });

  update();
  updateMotion();

  try {
    const { createScene } = await import("./scene3d.js");
    scene = createScene({ canvas, hero, stage, paused });
  } catch (error) {
    console.info("WebGL unavailable, using the 2D drawing.", error);
    // A canvas that once tried WebGL cannot be reused for 2D.
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    const { createFallbackScene } = await import("./scene2d.js");
    scene = createFallbackScene({ canvas: fresh, hero, stage });
    toggle.hidden = true;
  }
  scene.show(kind, slopeId);
}
