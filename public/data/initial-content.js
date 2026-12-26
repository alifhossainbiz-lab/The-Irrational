/*
 * The Irrational: permanent content file
 * ---------------------------------------------------------------
 * This is the permanent library. Every visitor sees what is listed here.
 * Edit "items" by hand, or replace this whole file with the one exported
 * from the Content manager (Data and backup > Download initial-content.js).
 *
 * This is a plain script (not an ES module) so that the site also works when
 * index.html is opened by double-click.
 *
 * PDF note example:
 *   {
 *     id: "seq-limits-01",               // unique; letters, digits, - and _
 *     type: "pdf",
 *     title: "Limits of Sequences",
 *     subtitle: "Definitions and first theorems",
 *     branch: "real-analysis",           // an id from "branches" below
 *     date: "2026-01-15",                // YYYY-MM-DD
 *     semester: "Semester 3",
 *     source: "assets/pdfs/seq-limits.pdf",   // local path or https:// link
 *     pages: 18,
 *     summary: "Definition and examples. Write maths inside $...$.",
 *     theorems: ["If $x_n \\to L$, the limit is unique"],   // write \\ for one backslash
 *     tags: ["limit", "epsilon"]
 *   }
 *
 * Tutorial example (the type is "video"):
 *   {
 *     id: "seq-limits-video",
 *     type: "video",
 *     title: "Seeing the Limit of a Sequence",
 *     branch: "real-analysis",
 *     source: "assets/videos/seq-limits.mp4", // .mp4/.webm, YouTube, Vimeo, or ""
 *     duration: 754,                          // seconds
 *     notes: "Notes on the narration and visuals",
 *     timestamps: [{ t: 0, label: "Introduction" }, { t: 95, label: "Choosing $\\varepsilon$" }],
 *     linkedPdfs: ["seq-limits-01"]
 *   }
 */
window.IRRATIONAL_LIBRARY = {
  "version": 1,
  "site": {
    "showManager": true
  },
  "branches": [
    { "id": "real-analysis", "name": "Real Analysis", "note": "Limits, continuity, measure", "symbol": "\\mathbb{R}" },
    { "id": "linear-algebra", "name": "Linear Algebra", "note": "Vector spaces, eigenvalues", "symbol": "\\lambda" },
    { "id": "abstract-algebra", "name": "Abstract Algebra", "note": "Groups, rings, fields", "symbol": "\\oplus" },
    { "id": "calculus", "name": "Calculus", "note": "Derivatives, integrals, series", "symbol": "\\int" },
    { "id": "differential-equations", "name": "Differential Equations", "note": "Ordinary and partial", "symbol": "\\partial" },
    { "id": "topology", "name": "Topology", "note": "Open sets, compactness", "symbol": "\\mathcal{T}" },
    { "id": "probability", "name": "Probability", "note": "Random variables, limit laws", "symbol": "\\mathbb{P}" },
    { "id": "complex-analysis", "name": "Complex Analysis", "note": "Holomorphic functions", "symbol": "\\mathbb{C}" },
    { "id": "number-theory", "name": "Number Theory", "note": "Primes, congruences", "symbol": "\\varphi" },
    { "id": "differential-geometry", "name": "Differential Geometry", "note": "Curves, surfaces, manifolds", "symbol": "\\nabla" }
  ],
  "items": []
};
