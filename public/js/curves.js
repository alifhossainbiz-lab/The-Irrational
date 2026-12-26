// Pure mathematics behind the hero scene. No rendering code here, so both the
// WebGL scene and the 2D fallback draw exactly the same objects.

const ZEROS = "0".repeat(130);

export const SLOPES = {
  "3/2": { label: "3/2", value: 3 / 2, turns: 2, integer: "1", digits: "5", tail: ZEROS },
  "7/5": { label: "7/5", value: 7 / 5, turns: 5, integer: "1", digits: "4", tail: ZEROS },
  sqrt2: {
    label: "√2", value: Math.SQRT2, integer: "1",
    digits: "4142135623730950488016887242096980785696718753769480731766797379907324784621070388503875343276415727350138462309122970249248360558",
  },
  phi: {
    label: "φ", value: (1 + Math.sqrt(5)) / 2, integer: "1",
    digits: "6180339887498948482045868343656381177203091798057628621354486227052604628189024497072072041893911374847540880753868917521266338622",
  },
  pi: {
    label: "π", value: Math.PI, integer: "3",
    digits: "1415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679821480865132823066470938446095",
  },
  e: {
    label: "e", value: Math.E, integer: "2",
    digits: "7182818284590452353602874713526624977572470936999595749669676277240766303535475945713821785251664274274663919320030599218174135966",
  },
};

export const IRRATIONAL_TURNS = 46;
export const TORUS = { R: 2, r: 0.86 };

/** Straight line of the given slope, wound around a torus. */
export function torusWinding(slope, turns, stepsPerTurn = 170) {
  const count = Math.round(turns * stepsPerTurn) + 1;
  const points = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = (i / stepsPerTurn) * Math.PI * 2;
    const v = u * slope;
    const ring = TORUS.R + TORUS.r * Math.cos(v);
    points.set([ring * Math.cos(u), TORUS.r * Math.sin(v), ring * Math.sin(u)], i * 3);
    normals.set([Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)], i * 3);
  }
  return { points, normals };
}

/** Lorenz system (sigma 10, rho 28, beta 8/3) integrated with RK4. */
export function lorenzPath(start, steps = 5200, dt = 0.0065) {
  const flow = ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];
  const step = (p, k, h) => [p[0] + k[0] * h, p[1] + k[1] * h, p[2] + k[2] * h];
  const points = new Float32Array(steps * 3);
  let p = start;
  for (let i = 0; i < steps; i++) {
    points.set([p[0] * 0.105, (p[2] - 25) * 0.105, p[1] * 0.105], i * 3);
    const a = flow(p);
    const b = flow(step(p, a, dt / 2));
    const c = flow(step(p, b, dt / 2));
    const d = flow(step(p, c, dt));
    p = p.map((value, j) => value + (dt / 6) * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
  }
  return points;
}

/** Icosahedron built from three perpendicular golden rectangles. */
export function goldenIcosahedron(scale = 1.36) {
  const phi = SLOPES.phi.value;
  const rectangles = [
    [[0, 1, phi], [0, -1, phi], [0, -1, -phi], [0, 1, -phi]],
    [[1, phi, 0], [-1, phi, 0], [-1, -phi, 0], [1, -phi, 0]],
    [[phi, 0, 1], [phi, 0, -1], [-phi, 0, -1], [-phi, 0, 1]],
  ].map((corners) => corners.map((corner) => corner.map((value) => value * scale)));
  const vertices = rectangles.flat();
  const edges = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const length = Math.hypot(...vertices[i].map((value, k) => value - vertices[j][k]));
      if (Math.abs(length - 2 * scale) < 1e-6) edges.push([vertices[i], vertices[j]]);
    }
  }
  return { rectangles, vertices, edges };
}
