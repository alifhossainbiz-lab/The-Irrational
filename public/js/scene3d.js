// Interactive WebGL hero: torus windings, a Lorenz pair and a golden icosahedron,
// surrounded by floating mathematical symbols.

import * as THREE from "../vendor/three/three.module.min.js";
import { SLOPES, IRRATIONAL_TURNS, TORUS, torusWinding, lorenzPath, goldenIcosahedron } from "./curves.js";

const COLORS = { bg: 0x07090f, amber: 0xf59e0b, cyan: 0x22d3ee, violet: 0xa78bfa };
const CAMERA_DISTANCE = 12;
const FOV = 34;
const OBJECT_SIZE = 5.9;
const SIDES = 5;

// [glyph, font, colour, x, y, z, size]
const SYMBOLS = [
  ["π", "italic 108px KaTeX_Math", "#f59e0b", -3.4, 1.9, -1.0, 0.95],
  ["√2", "108px KaTeX_Main", "#a78bfa", 2.95, 2.15, -1.2, 1.0],
  ["φ", "italic 108px KaTeX_Math", "#22d3ee", 3.15, -2.0, -0.4, 0.9],
  ["e", "italic 108px KaTeX_Math", "#eef1f8", -3.3, -1.9, 0.2, 0.75],
  ["∞", "108px KaTeX_Main", "#f59e0b", 0.5, 2.75, -2.2, 0.95],
  ["∫", "76px KaTeX_Size2", "#22d3ee", -1.55, 2.75, -2.4, 1.3],
  ["∂", "108px KaTeX_Main", "#a78bfa", 1.75, -2.6, -1.2, 0.75],
  ["∇", "108px KaTeX_Main", "#eef1f8", -1.9, -2.65, -1.4, 0.7],
  ["λ", "italic 108px KaTeX_Math", "#22d3ee", 3.55, 0.75, -2.2, 0.85],
  ["∀", "108px KaTeX_Main", "#f59e0b", -4.6, -1.0, -3.2, 0.8],
  ["∃", "108px KaTeX_Main", "#a78bfa", -4.3, 0.5, -2.8, 0.8],
  ["R", "108px KaTeX_AMS", "#eef1f8", 2.1, 3.25, -3.6, 0.95],
  ["C", "108px KaTeX_AMS", "#f59e0b", 0.1, -3.3, -3.4, 0.95],
  ["⊕", "108px KaTeX_Main", "#22d3ee", -3.2, 3.3, -3.8, 0.8],
];

/** Thin lit tube along a polyline; its draw range can grow over time. */
function buildTube(points, normals, radius, colorAt) {
  const count = points.length / 3;
  const position = new Float32Array(count * SIDES * 3);
  const normal = new Float32Array(count * SIDES * 3);
  const color = new Float32Array(count * SIDES * 3);
  const index = new Uint32Array((count - 1) * SIDES * 6);
  const p = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const n = new THREE.Vector3(0.31, 0.9, 0.29);
  const b = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const tint = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const before = Math.max(0, i - 1) * 3;
    const after = Math.min(count - 1, i + 1) * 3;
    p.fromArray(points, i * 3);
    tangent.fromArray(points, after).sub(offset.fromArray(points, before)).normalize();
    if (normals) n.fromArray(normals, i * 3);
    // Without given normals, carry the previous one along the curve.
    n.addScaledVector(tangent, -n.dot(tangent)).normalize();
    b.crossVectors(tangent, n);
    colorAt(i / (count - 1), i, tint);
    for (let s = 0; s < SIDES; s++) {
      const angle = (s / SIDES) * Math.PI * 2;
      const at = (i * SIDES + s) * 3;
      offset.copy(n).multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
      offset.toArray(normal, at);
      offset.multiplyScalar(radius).add(p).toArray(position, at);
      tint.toArray(color, at);
    }
  }
  let k = 0;
  for (let i = 0; i < count - 1; i++) {
    for (let s = 0; s < SIDES; s++) {
      const next = (s + 1) % SIDES;
      const a = i * SIDES + s;
      const c = i * SIDES + next;
      index[k++] = a; index[k++] = a + SIDES; index[k++] = c;
      index[k++] = c; index[k++] = a + SIDES; index[k++] = c + SIDES;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
  return new THREE.Mesh(geometry, material);
}

/** A tube plus a bright tip that draws itself. */
function growingCurve({ points, normals, radius, colorAt, tipColor, pointsPerSecond, acceleration = 0 }) {
  const group = new THREE.Group();
  const count = points.length / 3;
  const tube = buildTube(points, normals, radius, colorAt);
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 3.6, 16, 12),
    new THREE.MeshBasicMaterial({ color: tipColor }),
  );
  tube.frustumCulled = false;
  group.add(tube, tip);
  let drawn = 0;
  let age = 0;

  const show = () => {
    const last = Math.min(count - 1, Math.floor(drawn));
    tube.geometry.setDrawRange(0, last * SIDES * 6);
    tip.position.fromArray(points, last * 3);
  };
  show();
  return {
    group,
    advance(dt) {
      if (drawn >= count - 1) return;
      age += dt;
      drawn = Math.min(count - 1, drawn + dt * (pointsPerSecond + acceleration * age));
      show();
    },
    finish() {
      drawn = count - 1;
      show();
    },
  };
}

function makeTorus(slopeId) {
  const slope = SLOPES[slopeId];
  const rational = Boolean(slope.turns);
  const { points, normals } = torusWinding(slope.value, slope.turns || IRRATIONAL_TURNS);
  const amber = new THREE.Color(COLORS.amber);
  const cyan = new THREE.Color(COLORS.cyan);
  const violet = new THREE.Color(COLORS.violet);
  const curve = growingCurve({
    points,
    normals,
    radius: rational ? 0.038 : 0.019,
    tipColor: 0xfff3d6,
    pointsPerSecond: rational ? 170 : 260,
    acceleration: rational ? 0 : 70,
    // Outer rim amber, top and bottom violet, inner hole cyan.
    colorAt: (t, i, out) => {
      const outward = (Math.hypot(points[i * 3], points[i * 3 + 2]) - TORUS.R) / TORUS.r;
      if (outward > 0) out.lerpColors(violet, amber, Math.min(1, outward * 1.5));
      else out.lerpColors(violet, cyan, Math.min(1, -outward * 1.3));
    },
  });
  const core = new THREE.Mesh(
    new THREE.TorusGeometry(TORUS.R, TORUS.r * 0.985, 40, 120).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x080c18, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.9 }),
  );
  curve.group.add(core);
  return { group: curve.group, parts: [curve], tilt: 0.62 };
}

function makeLorenz() {
  const group = new THREE.Group();
  const parts = [[[1, 1, 20], COLORS.amber], [[1.002, 1, 20], COLORS.cyan]].map(([start, hex]) => {
    const dark = new THREE.Color(hex).multiplyScalar(0.45);
    const light = new THREE.Color(hex);
    const curve = growingCurve({
      points: lorenzPath(start),
      radius: 0.016,
      tipColor: hex,
      pointsPerSecond: 330,
      colorAt: (t, i, out) => out.lerpColors(dark, light, t),
    });
    group.add(curve.group);
    return curve;
  });
  return { group, parts, tilt: 0.08 };
}

function makeIcosahedron() {
  const group = new THREE.Group();
  const { rectangles, vertices, edges } = goldenIcosahedron(1.2);
  const up = new THREE.Vector3(0, 1, 0);
  const rod = (from, to, radius, material) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    group.add(mesh);
  };
  const frame = new THREE.MeshStandardMaterial({ color: 0xc9d3e8, roughness: 0.4, metalness: 0.2 });
  edges.forEach(([a, b]) => rod(a, b, 0.021, frame));
  const ball = new THREE.SphereGeometry(0.075, 20, 14);
  vertices.forEach((vertex) => {
    const mesh = new THREE.Mesh(ball, frame);
    mesh.position.set(...vertex);
    group.add(mesh);
  });
  [COLORS.amber, COLORS.cyan, COLORS.violet].forEach((hex, i) => {
    const corners = rectangles[i];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners.flat(), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false,
    })));
    const line = new THREE.MeshBasicMaterial({ color: hex });
    corners.forEach((corner, k) => rod(corner, corners[(k + 1) % 4], 0.017, line));
  });
  return { group, parts: [], tilt: 0.3 };
}

async function makeSymbols() {
  const group = new THREE.Group();
  if (document.fonts?.load) {
    await Promise.allSettled(SYMBOLS.map(([glyph, font]) => document.fonts.load(font, glyph)));
  }
  for (const [glyph, font, color, x, y, z, size] of SYMBOLS) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 224;
    const context = canvas.getContext("2d");
    context.font = font;
    context.fillStyle = color;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(glyph, 112, 116);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const opacity = THREE.MathUtils.clamp(0.62 + z * 0.09, 0.24, 0.62);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity, depthWrite: false }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size * 1.5);
    sprite.userData = { y, phase: x * 1.7 + z };
    group.add(sprite);
  }
  return group;
}

function dispose(root) {
  root.traverse((node) => {
    node.geometry?.dispose();
    node.material?.dispose();
  });
}

/**
 * @param canvas full-hero canvas
 * @param hero   section that owns the canvas
 * @param stage  element whose centre and size the object should match
 */
export function createScene({ canvas, hero, stage, paused }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(COLORS.bg, 12.5, 21);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.z = CAMERA_DISTANCE;

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x8fa0c8, 2.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(4, 6, 7);
  scene.add(key);

  const world = new THREE.Group();
  const pivot = new THREE.Group();
  world.add(pivot);
  scene.add(world);

  let current = null;
  let symbols = null;
  let visible = true;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let slowFrames = 0;
  const rotation = { x: 0, y: 0.5, vx: 0, vy: 0 };
  const pointer = { x: 0, y: 0, dragging: false, lastX: 0, lastY: 0 };

  makeSymbols().then((group) => {
    symbols = group;
    world.add(group);
    invalidate();
  });

  function layout() {
    const box = hero.getBoundingClientRect();
    const target = stage.getBoundingClientRect();
    const width = Math.max(1, Math.round(box.width));
    const height = Math.max(1, Math.round(box.height));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Shift the picture so the object sits exactly in the stage area.
    const centreX = target.left - box.left + target.width / 2;
    const centreY = target.top - box.top + target.height / 2;
    camera.setViewOffset(width, height, width / 2 - centreX, height / 2 - centreY, width, height);
    const unitsPerPixel = (2 * CAMERA_DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / height;
    const fit = Math.min(target.width, target.height * 1.12) * unitsPerPixel;
    world.scale.setScalar(fit / OBJECT_SIZE);
    invalidate();
  }

  function draw(dt) {
    clock += dt;
    if (!paused) {
      rotation.y += dt * 0.14;
      current?.parts.forEach((part) => part.advance(dt));
    }
    if (!pointer.dragging) {
      rotation.y += rotation.vy;
      rotation.x += rotation.vx;
      rotation.vx *= 0.93;
      rotation.vy *= 0.93;
      rotation.x *= 0.995;
    }
    const scroll = paused ? 0 : window.scrollY * 0.0009;
    pivot.rotation.set((current?.tilt || 0) + rotation.x + scroll, rotation.y, 0);
    const ease = paused ? 1 : 0.05;
    const aimX = paused ? 0 : pointer.x * 0.5;
    const aimY = paused ? 0 : -pointer.y * 0.35;
    camera.position.x += (aimX - camera.position.x) * ease;
    camera.position.y += (aimY - camera.position.y) * ease;
    camera.lookAt(0, 0, 0);
    symbols?.children.forEach((sprite) => {
      sprite.position.y = sprite.userData.y + Math.sin(clock * 0.45 + sprite.userData.phase) * 0.13;
    });
    renderer.render(scene, camera);
  }

  function loop(now) {
    frame = 0;
    const elapsed = last ? (now - last) / 1000 : 0.016;
    last = now;
    // Slow device: lower the resolution once instead of dropping frames.
    if (!paused && elapsed > 0.045 && elapsed < 0.5 && pixelRatio > 1) {
      if (++slowFrames > 45) {
        pixelRatio = 1;
        layout();
      }
    }
    draw(Math.min(elapsed, 0.05));
    const coasting = Math.abs(rotation.vx) + Math.abs(rotation.vy) > 0.0004;
    if (visible && !document.hidden && (!paused || pointer.dragging || coasting)) frame = requestAnimationFrame(loop);
    else last = 0;
  }

  function invalidate() {
    if (!frame) frame = requestAnimationFrame(loop);
  }

  new ResizeObserver(layout).observe(hero);
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
  }).observe(hero);
  document.addEventListener("visibilitychange", invalidate);

  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  });
  stage.addEventListener("pointerdown", (event) => {
    pointer.dragging = true;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    stage.setPointerCapture(event.pointerId);
    invalidate();
  });
  stage.addEventListener("pointermove", (event) => {
    if (!pointer.dragging) return;
    rotation.vy = (event.clientX - pointer.lastX) * 0.007;
    rotation.vx = (event.clientY - pointer.lastY) * 0.005;
    rotation.y += rotation.vy;
    rotation.x += rotation.vx;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
  });
  const release = () => { pointer.dragging = false; };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("keydown", (event) => {
    const turn = { ArrowLeft: [0, -0.035], ArrowRight: [0, 0.035], ArrowUp: [-0.025, 0], ArrowDown: [0.025, 0] }[event.key];
    if (!turn) return;
    event.preventDefault();
    [rotation.vx, rotation.vy] = turn;
    invalidate();
  });

  layout();

  return {
    show(kind, slopeId) {
      if (current) {
        pivot.remove(current.group);
        dispose(current.group);
      }
      current = kind === "lorenz" ? makeLorenz() : kind === "icosahedron" ? makeIcosahedron() : makeTorus(slopeId);
      if (paused) current.parts.forEach((part) => part.finish());
      pivot.add(current.group);
      invalidate();
    },
    setPaused(value) {
      paused = value;
      if (paused) current?.parts.forEach((part) => part.finish());
      invalidate();
    },
  };
}
