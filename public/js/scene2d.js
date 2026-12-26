// Static 2D drawing of the hero objects for browsers without WebGL.

import { SLOPES, IRRATIONAL_TURNS, torusWinding, lorenzPath, goldenIcosahedron } from "./curves.js";

const AMBER = "#f59e0b";
const CYAN = "#22d3ee";
const VIOLET = "#a78bfa";

export function createFallbackScene({ canvas, hero, stage }) {
  let kind = "torus";
  let slopeId = "sqrt2";

  function draw() {
    const box = hero.getBoundingClientRect();
    const target = stage.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = box.width * ratio;
    canvas.height = box.height * ratio;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.translate(target.left - box.left + target.width / 2, target.top - box.top + target.height / 2);
    const scale = Math.min(target.width, target.height) / 6.2;
    const tilt = kind === "torus" ? 0.75 : 0.3;
    const project = (x, y, z) => {
      const turn = 0.5;
      const rx = x * Math.cos(turn) + z * Math.sin(turn);
      const rz = -x * Math.sin(turn) + z * Math.cos(turn);
      return [rx * scale, -(y * Math.cos(tilt) - rz * Math.sin(tilt)) * scale];
    };
    const path = (points, color, alpha, width) => {
      context.beginPath();
      for (let i = 0; i < points.length; i += 3) {
        const [px, py] = project(points[i], points[i + 1], points[i + 2]);
        if (i) context.lineTo(px, py);
        else context.moveTo(px, py);
      }
      context.strokeStyle = color;
      context.globalAlpha = alpha;
      context.lineWidth = width;
      context.stroke();
    };

    if (kind === "lorenz") {
      path(lorenzPath([1, 1, 20]), AMBER, 0.7, 0.9);
      path(lorenzPath([1.002, 1, 20]), CYAN, 0.7, 0.9);
    } else if (kind === "icosahedron") {
      const { rectangles, edges } = goldenIcosahedron();
      edges.forEach((edge) => path(edge.flat(), "#c9d3e8", 0.7, 1.2));
      [AMBER, CYAN, VIOLET].forEach((color, i) => path([...rectangles[i], rectangles[i][0]].flat(), color, 1, 2));
    } else {
      const slope = SLOPES[slopeId];
      const { points } = torusWinding(slope.value, slope.turns || IRRATIONAL_TURNS / 2);
      path(points, AMBER, slope.turns ? 1 : 0.55, slope.turns ? 2.2 : 0.8);
    }
  }

  new ResizeObserver(draw).observe(hero);
  return {
    show(nextKind, nextSlope) {
      kind = nextKind;
      slopeId = nextSlope;
      draw();
    },
    setPaused() {},
  };
}
