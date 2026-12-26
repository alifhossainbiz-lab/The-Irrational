// "Try to hit zero": the distance from q√2 to the nearest whole number.

import { tex } from "./utils.js";

const MAX_Q = 200;
const WIDTH = 640;
const HEIGHT = 280;
const PAD = { left: 52, right: 14, top: 26, bottom: 30 };

const x = (q) => PAD.left + ((q - 1) / (MAX_Q - 1)) * (WIDTH - PAD.left - PAD.right);
const y = (d) => HEIGHT - PAD.bottom - (d / 0.5) * (HEIGHT - PAD.top - PAD.bottom);

export function initSqrt2() {
  const chart = document.querySelector("#sqrt2-chart");
  const slider = document.querySelector("#sqrt2-q");
  const readout = document.querySelector("#sqrt2-readout");
  if (!chart || !slider || !readout) return;

  const rows = [];
  let best = Infinity;
  for (let q = 1; q <= MAX_Q; q++) {
    const p = Math.round(q * Math.SQRT2);
    const distance = Math.abs(q * Math.SQRT2 - p);
    const record = distance < best;
    if (record) best = distance;
    rows.push({ q, p, distance, record });
  }

  const dots = rows
    .map((row) => `<circle cx="${x(row.q).toFixed(1)}" cy="${y(row.distance).toFixed(1)}" r="${row.record ? 4 : 2}" class="${row.record ? "record" : "dot"}"/>`)
    .join("");
  const labels = rows
    .filter((row) => row.record && row.q >= 12)
    .map((row) => `<text x="${x(row.q).toFixed(1)}" y="${(y(row.distance) - (row.q === 12 ? 20 : 10)).toFixed(1)}" text-anchor="middle" class="record-label${row.q < 70 ? " minor" : ""}">${row.p}/${row.q}</text>`)
    .join("");
  chart.innerHTML = `
    <line x1="${PAD.left}" x2="${WIDTH - PAD.right}" y1="${y(0)}" y2="${y(0)}" class="axis"/>
    <line x1="${PAD.left}" x2="${WIDTH - PAD.right}" y1="${y(0.5)}" y2="${y(0.5)}" class="axis faint"/>
    <text x="${PAD.left - 8}" y="${y(0) + 4}" text-anchor="end">0</text>
    <text x="${PAD.left - 8}" y="${y(0.5) + 4}" text-anchor="end">0.5</text>
    <text x="${PAD.left}" y="${HEIGHT - 8}">q = 1</text>
    <text x="${WIDTH - PAD.right}" y="${HEIGHT - 8}" text-anchor="end">q = ${MAX_Q}</text>
    ${dots}${labels}
    <line class="cursor" y1="${y(0.5)}" y2="${y(0)}"/>
    <circle class="current" r="6"/>`;
  const cursor = chart.querySelector(".cursor");
  const current = chart.querySelector(".current");

  function select(q) {
    const row = rows[q - 1];
    cursor.setAttribute("x1", x(q));
    cursor.setAttribute("x2", x(q));
    current.setAttribute("cx", x(q));
    current.setAttribute("cy", y(row.distance));
    const gap = row.p ** 2 - 2 * row.q ** 2;
    readout.innerHTML = `
      <div><dt>Nearest fraction</dt><dd>${tex(`\\tfrac{${row.p}}{${row.q}}`)}<small>${(row.p / row.q).toFixed(8)}</small></dd></div>
      <div><dt>${tex("p^2 - 2q^2")}</dt><dd class="gap">${gap > 0 ? "+" : "−"}${Math.abs(gap)}</dd></div>`;
    slider.setAttribute("aria-valuetext", `denominator ${q}, numerator ${row.p}, difference ${gap}`);
  }

  slider.addEventListener("input", () => select(Number(slider.value)));
  chart.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const box = chart.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * WIDTH;
    const q = Math.round(1 + ((position - PAD.left) / (WIDTH - PAD.left - PAD.right)) * (MAX_Q - 1));
    slider.value = Math.min(MAX_Q, Math.max(1, q));
    select(Number(slider.value));
  });
  select(Number(slider.value));
}
