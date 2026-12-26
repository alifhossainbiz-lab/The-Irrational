// Library store.
//
// The permanent library lives in data/initial-content.js. Browser edits are kept
// as an overlay (changed items + deleted ids) in localStorage, so new items added
// to the data file always show up, even for someone who has local edits.
// Once an exported file replaces the data file, matching overlay entries vanish.

const KEY = "irrational.library.v1";
const LOCAL_FALLBACK = { upserts: {}, deleted: [] };

const str = (value, max = 4000) => (typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, max) : "");
const list = (value) => (Array.isArray(value) ? value : []);
const positiveInt = (value) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export const newId = (type) =>
  `${type}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Only relative paths and http(s) links are allowed as a source. */
export function isSafeSource(source) {
  if (!source) return true;
  if (/^https?:\/\//i.test(source)) {
    try {
      return Boolean(new URL(source).hostname);
    } catch {
      return false;
    }
  }
  return !/^[a-z][a-z0-9+.-]*:/i.test(source) && !source.startsWith("//");
}

/** Validate and clean one item. Returns null if it cannot be used. */
export function normalizeItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = raw.type === "pdf" || raw.type === "video" ? raw.type : null;
  const title = str(raw.title, 300);
  if (!type || !title) return null;

  const id = /^[\w-]{1,80}$/.test(raw.id || "") ? raw.id : newId(type);
  const source = str(raw.source, 2000);
  const item = {
    id,
    type,
    title,
    subtitle: str(raw.subtitle ?? raw.titleEn, 300),
    branch: str(raw.branch, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(raw.date || "") ? raw.date : "",
    semester: str(raw.semester, 120),
    source: isSafeSource(source) ? source : "",
    summary: str(raw.summary),
    tags: list(raw.tags).map((tag) => str(tag, 60)).filter(Boolean),
  };
  if (type === "pdf") {
    item.pages = positiveInt(raw.pages);
    item.theorems = list(raw.theorems).map((line) => str(line, 1000)).filter(Boolean);
  } else {
    item.duration = positiveInt(raw.duration);
    item.notes = str(raw.notes);
    item.timestamps = list(raw.timestamps)
      .filter((mark) => mark && Number.isFinite(Number(mark.t)))
      .map((mark) => ({ t: Math.max(0, Number(mark.t)), label: str(mark.label, 300) }))
      .sort((a, b) => a.t - b.t);
    item.linkedPdfs = list(raw.linkedPdfs).map((ref) => str(ref, 80)).filter(Boolean);
  }
  if (raw.sample === true) item.sample = true;
  item.updatedAt = str(raw.updatedAt, 40);
  return item;
}

export function createStore(library) {
  const base = new Map();
  for (const raw of list(library?.items)) {
    const item = normalizeItem(raw);
    if (item) base.set(item.id, item);
  }

  const listeners = new Set();
  let overlay = read();
  let persistent = true;
  prune();

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      const upserts = {};
      for (const raw of Object.values(saved?.upserts || {})) {
        const item = normalizeItem(raw);
        if (item) upserts[item.id] = item;
      }
      return { upserts, deleted: list(saved?.deleted).filter((id) => typeof id === "string") };
    } catch {
      return structuredClone(LOCAL_FALLBACK);
    }
  }

  function write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(overlay));
      persistent = true;
    } catch {
      persistent = false;
    }
  }

  function commit() {
    prune();
    write();
    listeners.forEach((listener) => listener());
    return persistent;
  }

  /** Drop overlay entries that the data file already contains. */
  function prune() {
    for (const [id, item] of Object.entries(overlay.upserts)) {
      const original = base.get(id);
      if (!original) continue;
      const same = JSON.stringify(original) === JSON.stringify(item);
      if (same || original.updatedAt > item.updatedAt) delete overlay.upserts[id];
    }
    overlay.deleted = overlay.deleted.filter((id) => base.has(id));
  }

  function all() {
    const merged = new Map(base);
    overlay.deleted.forEach((id) => merged.delete(id));
    Object.values(overlay.upserts).forEach((item) => merged.set(item.id, item));
    return [...merged.values()];
  }

  function put(item) {
    overlay.deleted = overlay.deleted.filter((id) => id !== item.id);
    overlay.upserts[item.id] = item;
  }

  function drop(id) {
    delete overlay.upserts[id];
    if (base.has(id) && !overlay.deleted.includes(id)) overlay.deleted.push(id);
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    overlay = read();
    prune();
    listeners.forEach((listener) => listener());
  });

  const snapshot = () => ({
    version: 1,
    site: library?.site || { showManager: true },
    branches: list(library?.branches),
    items: all(),
  });

  return {
    all,
    get: (id) => all().find((item) => item.id === id) || null,
    subscribe: (listener) => listeners.add(listener),
    localChanges: () => Object.keys(overlay.upserts).length + overlay.deleted.length,

    save(raw) {
      const item = normalizeItem({ ...raw, updatedAt: new Date().toISOString() });
      if (!item) return { item: null, persistent };
      put(item);
      return { item, persistent: commit() };
    },

    /** Delete an item and return a function that brings it back. */
    remove(id) {
      const before = structuredClone(overlay);
      drop(id);
      commit();
      return () => {
        overlay = before;
        commit();
      };
    },

    addSamples(samples) {
      samples.forEach((raw) => {
        const item = normalizeItem({ ...raw, sample: true, updatedAt: new Date().toISOString() });
        if (item) put(item);
      });
      return commit();
    },

    removeSamples() {
      all().filter((item) => item.sample).forEach((item) => drop(item.id));
      return commit();
    },

    /** Import parsed JSON. mode: "merge" keeps other items, "replace" does not. */
    importData(data, mode) {
      const source = Array.isArray(data) ? data : data?.items;
      if (!Array.isArray(source)) throw new Error("no-items");
      const items = source.map(normalizeItem).filter(Boolean);
      if (source.length && !items.length) throw new Error("no-valid-items");
      if (mode === "replace") all().forEach((item) => drop(item.id));
      const now = new Date().toISOString();
      items.forEach((item) => {
        const original = base.get(item.id);
        // Imported data must win over an older or undated copy in the data file.
        const newer = original && original.updatedAt > item.updatedAt;
        put(newer ? { ...item, updatedAt: now } : item);
      });
      return { added: items.length, skipped: source.length - items.length, persistent: commit() };
    },

    resetLocal() {
      overlay = structuredClone(LOCAL_FALLBACK);
      return commit();
    },

    exportJSON: () => JSON.stringify({ ...snapshot(), exportedAt: new Date().toISOString() }, null, 2),

    exportJS: () =>
      [
        "/*",
        " * The Irrational: permanent content file",
        " * Exported from the Content manager. Replace data/initial-content.js with this file,",
        " * and remember to put new files in assets/pdfs/ and assets/videos/.",
        " */",
        `window.IRRATIONAL_LIBRARY = ${JSON.stringify(snapshot(), null, 2)};`,
        "",
      ].join("\n"),
  };
}
