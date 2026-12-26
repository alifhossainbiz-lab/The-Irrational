// Library listing: tabs, branches, search, cards and empty states.

import { esc, tex, richText, plural, searchKey, firstFormula, formatDate, formatTime } from "./utils.js";

const TYPE_NAMES = { pdf: "PDF note", video: "Tutorial" };

/** A Lissajous figure chosen by the item's id, so every video has its own cover. */
function lissajous(id, dashed) {
  let hash = 7;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const [a, b] = [[3, 2], [5, 4], [4, 3], [5, 3], [7, 4], [5, 2]][hash % 6];
  const phase = 0.5 + ((hash >> 4) % 10) / 9;
  let d = "";
  for (let i = 0; i <= 420; i++) {
    const t = (i / 420) * Math.PI * 2;
    d += `${i ? "L" : "M"}${(160 + 112 * Math.sin(a * t + phase)).toFixed(1)} ${(80 + 60 * Math.sin(b * t)).toFixed(1)}`;
  }
  return `<svg class="curve${dashed ? " dashed" : ""}" viewBox="0 0 320 160" aria-hidden="true"><path d="${d}"/></svg>`;
}

function cover(item, branch) {
  if (item.type === "video") {
    return `<div class="cover cover-video">${lissajous(item.id, !item.source)}
      ${item.source
        ? `<svg class="play" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23"/><path d="M19.5 15.5v17l14-8.5z"/></svg>`
        : `<span class="cover-note">Not ready yet</span>`}
      ${item.duration ? `<span class="time">${formatTime(item.duration)}</span>` : ""}</div>`;
  }
  const formula = firstFormula([...item.theorems, item.summary]) || branch?.symbol || "\\pi";
  return `<div class="cover cover-pdf"><span class="formula">${tex(formula)}</span>
    ${item.source ? "" : `<span class="cover-note">No file yet</span>`}</div>`;
}

function card(item, branch) {
  const facts = [
    item.type === "pdf" && item.pages ? plural(item.pages, "page") : "",
    item.semester ? esc(item.semester) : "",
    formatDate(item.date),
  ].filter(Boolean);
  return `<li class="card" data-type="${item.type}">
    ${cover(item, branch)}
    <div class="card-body">
      <p class="card-kind"><span class="kind">${TYPE_NAMES[item.type]}</span>${item.sample ? `<span class="badge">Sample</span>` : ""}</p>
      <h3><button type="button" class="card-open" data-open="${esc(item.id)}">${richText(item.title)}</button></h3>
      ${item.subtitle ? `<p class="card-en">${esc(item.subtitle)}</p>` : ""}
      ${item.summary ? `<p class="card-summary">${richText(item.summary)}</p>` : ""}
      <p class="card-meta"><span class="branch-name">${esc(branch?.name || item.branch || "No branch")}</span>${facts.map((fact) => `<span>${fact}</span>`).join("")}</p>
    </div>
  </li>`;
}

const EMPTY = {
  pdf: {
    title: "No PDF notes have been added yet",
    text: "Uploaded lecture notes will appear here, sorted by branch, with their key theorems.",
    art: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M30 12h42l20 20v76H30z"/><path d="M72 12v20h20"/><path class="faint" d="M42 48h38M42 60h38M42 72h26"/><path class="hot" d="M42 92l5-3 6 11 7-26h22"/></svg>`,
    add: "Add a PDF note",
  },
  video: {
    title: "No tutorials have been added yet",
    text: "You can write down the plan, timestamps and related notes before a tutorial is ready.",
    art: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M12 28h96v64H12z"/><path class="faint" d="M12 104h96"/><path class="hot" d="M12 104h30"/><path d="M22 60c8-26 16-26 24 0s16 26 24 0 16-26 28-4"/></svg>`,
    add: "Add a tutorial",
  },
};

function emptyPanel(type, canManage, withSamples) {
  const copy = EMPTY[type];
  return `<div class="empty" data-type="${type}">
    ${copy.art}
    <h3>${copy.title}</h3>
    <p>${copy.text}</p>
    ${canManage ? `<div class="actions">
      <button type="button" class="button" data-add="${type}">${copy.add}</button>
      ${withSamples ? `<button type="button" class="link-button" data-samples>Try it with samples</button>` : ""}
    </div>` : ""}
  </div>`;
}

export function initLibrary({ store, branches, canManage, onOpen, onAdd, onSamples }) {
  const root = document.querySelector("#library");
  const results = root.querySelector("#results");
  const summary = root.querySelector("#result-summary");
  const branchList = root.querySelector("#branch-list");
  const branchSelect = root.querySelector("#branch-select");
  const search = root.querySelector("#search");
  const sort = root.querySelector("#sort");
  const branchById = new Map(branches.map((branch) => [branch.id, branch]));
  const state = { type: "all", branch: "", query: "", sort: "new" };

  const haystack = (item) => {
    const branch = branchById.get(item.branch);
    return searchKey([
      item.title, item.subtitle, branch?.name, branch?.note, item.branch, item.semester, item.summary, item.notes,
      ...(item.theorems || []), ...(item.timestamps || []).map((mark) => mark.label), ...item.tags,
    ].join(" "));
  };

  const sorters = {
    new: (a, b) => (b.date || "").localeCompare(a.date || "") || b.updatedAt.localeCompare(a.updatedAt),
    old: (a, b) => (a.date || "9999").localeCompare(b.date || "9999"),
    title: (a, b) => a.title.localeCompare(b.title, "en"),
  };

  function reset() {
    Object.assign(state, { type: "all", branch: "", query: "" });
    search.value = "";
    render();
  }

  function renderFilters(all) {
    const inType = all.filter((item) => state.type === "all" || item.type === state.type);
    root.querySelectorAll("[data-tab]").forEach((tab) => {
      const type = tab.dataset.tab;
      const count = all.filter((item) => type === "all" || item.type === type).length;
      tab.setAttribute("aria-pressed", type === state.type);
      tab.querySelector("b").textContent = count;
    });
    const count = (id) => inType.filter((item) => item.branch === id).length;
    branchList.innerHTML = [
      `<li><button type="button" data-branch="" aria-pressed="${!state.branch}"><span class="symbol">${tex("\\forall")}</span><span>All branches</span><b>${inType.length}</b></button></li>`,
      ...branches.map((branch) => `<li><button type="button" data-branch="${esc(branch.id)}" aria-pressed="${state.branch === branch.id}" class="${count(branch.id) ? "" : "is-zero"}">
        <span class="symbol">${tex(branch.symbol)}</span><span>${esc(branch.name)}<small>${esc(branch.note)}</small></span><b>${count(branch.id)}</b></button></li>`),
    ].join("");
    branchSelect.innerHTML = `<option value="">All branches (${inType.length})</option>${branches
      .map((branch) => `<option value="${esc(branch.id)}">${esc(branch.name)} (${count(branch.id)})</option>`)
      .join("")}`;
    branchSelect.value = state.branch;
  }

  function fitFormulas() {
    results.querySelectorAll(".formula").forEach((node) => {
      node.style.fontSize = "";
      const available = node.parentElement.clientWidth - 40;
      const size = parseFloat(getComputedStyle(node).fontSize);
      if (node.scrollWidth > available) node.style.fontSize = `${Math.max(9, (size * available) / node.scrollWidth)}px`;
    });
  }

  function render() {
    const all = store.all();
    renderFilters(all);
    const words = searchKey(state.query).split(/\s+/).filter(Boolean);
    const shown = all
      .filter((item) => state.type === "all" || item.type === state.type)
      .filter((item) => !state.branch || item.branch === state.branch)
      .filter((item) => {
        const text = words.length ? haystack(item) : "";
        return words.every((word) => text.includes(word));
      })
      .sort(sorters[state.sort]);

    if (shown.length) {
      summary.textContent = plural(shown.length, "result");
      results.innerHTML = `<ul class="cards">${shown.map((item) => card(item, branchById.get(item.branch))).join("")}</ul>`;
      fitFormulas();
      return;
    }

    summary.textContent = "";
    const ofType = all.filter((item) => state.type === "all" || item.type === state.type);
    if (!ofType.length) {
      const types = state.type === "all" ? ["pdf", "video"] : [state.type];
      results.innerHTML = `<div class="empties">${types.map((type) => emptyPanel(type, canManage, !all.length)).join("")}</div>`;
      return;
    }
    const branch = branchById.get(state.branch);
    const onlyBranch = branch && !words.length;
    results.innerHTML = `<div class="empty">
      <span class="empty-symbol">${tex(onlyBranch ? branch.symbol : "\\varnothing")}</span>
      <h3>${onlyBranch ? `Nothing in ${esc(branch.name)} yet` : "Nothing matches this search"}</h3>
      <p>${onlyBranch ? "Other branches have content." : "Try another word, or clear the filters."}</p>
      <div class="actions">
        <button type="button" class="button" data-reset>Show all content</button>
        ${canManage && onlyBranch ? `<button type="button" class="link-button" data-add="${state.type === "video" ? "video" : "pdf"}">Add to this branch</button>` : ""}
      </div>
    </div>`;
  }

  root.addEventListener("click", (event) => {
    const target = event.target.closest("[data-tab], [data-branch], [data-open], [data-add], [data-samples], [data-reset]");
    if (!target) return;
    const { tab, branch, open, add } = target.dataset;
    if (tab) {
      state.type = tab;
      render();
    } else if (branch !== undefined) {
      state.branch = branch;
      render();
      branchList.querySelector(`[data-branch="${CSS.escape(branch)}"]`)?.focus();
    } else if (open) onOpen(open);
    else if (add) onAdd({ type: add, branch: state.branch });
    else if ("samples" in target.dataset) onSamples();
    else reset();
  });
  search.addEventListener("input", () => {
    state.query = search.value;
    render();
  });
  sort.addEventListener("change", () => {
    state.sort = sort.value;
    render();
  });
  branchSelect.addEventListener("change", () => {
    state.branch = branchSelect.value;
    render();
  });
  document.addEventListener("keydown", (event) => {
    const typing = event.target.closest?.("input, textarea, select, dialog");
    if (event.key !== "/" || typing || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    search.focus();
  });

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitFormulas, 150);
  });
  document.fonts?.ready.then(fitFormulas);
  store.subscribe(render);
  render();
}
