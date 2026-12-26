// Media sources: files picked in the browser (IndexedDB), project files and embeds.

const DB_NAME = "irrational-files";
const STORE = "files";
let dbPromise;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function withStore(mode, run) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = run(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/** Files are stored under their project path, e.g. "assets/pdfs/limits.pdf". */
export const localFiles = {
  put: (path, file) => withStore("readwrite", (store) => store.put(file, path)),
  get: async (path) => {
    try {
      return (await withStore("readonly", (store) => store.get(path))) || null;
    } catch {
      return null;
    }
  },
  /** Free space held by files that no item refers to any more. */
  prune: async (usedPaths) => {
    try {
      const keys = await withStore("readonly", (store) => store.getAllKeys());
      const unused = keys.filter((key) => !usedPaths.has(key));
      if (unused.length) {
        await withStore("readwrite", (store) => {
          unused.forEach((key) => store.delete(key));
        });
      }
    } catch {
      /* private mode: nothing was stored */
    }
  },
};

const isExternal = (source) => /^https?:\/\//i.test(source);

/** Encode a project path safely: accents, spaces and # all work. */
function encodePath(path) {
  return path
    .replace(/\\/g, "/")
    .split("/")
    .map((part) => {
      try {
        return encodeURIComponent(decodeURIComponent(part));
      } catch {
        return encodeURIComponent(part);
      }
    })
    .join("/");
}

function embedInfo(source) {
  const url = new URL(source);
  const host = url.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be" || host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    const id = host === "youtu.be"
      ? url.pathname.slice(1)
      : url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts|live)\/([\w-]+)/)?.[1];
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return { kind: "embed", seek: true, url: (t = 0) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&start=${Math.floor(t)}${t ? "&autoplay=1" : ""}` };
    }
  }
  if (host.endsWith("vimeo.com")) {
    const id = url.pathname.match(/(\d{6,})/)?.[1];
    if (id) return { kind: "embed", seek: true, url: (t = 0) => `https://player.vimeo.com/video/${id}${t ? `?autoplay=1#t=${Math.floor(t)}s` : ""}` };
  }
  if (host === "drive.google.com") {
    const id = url.pathname.match(/\/d\/([\w-]+)/)?.[1] || url.searchParams.get("id");
    if (id) return { kind: "embed", seek: false, url: () => `https://drive.google.com/file/d/${id}/preview` };
  }
  return null;
}

/**
 * Work out how to show an item. Result kinds:
 *   none | missing | embed (iframe) | file (direct url)
 * origin: "project" | "browser" | "web"
 */
export async function resolveSource(item) {
  const source = item.source;
  if (!source) return { kind: "none" };

  if (isExternal(source)) {
    const embed = embedInfo(source);
    if (embed) return { ...embed, origin: "web", href: source };
    if (item.type === "video" && !/\.(mp4|webm|ogv|ogg|mov|m4v)(\?|#|$)/i.test(source)) {
      return { kind: "embed", seek: false, url: () => source, origin: "web", href: source };
    }
    return { kind: "file", src: source, href: source, origin: "web" };
  }

  const path = encodePath(source);
  const picked = await localFiles.get(source);

  if (location.protocol !== "file:") {
    try {
      const response = await fetch(path, { method: "HEAD" });
      const isPage = (response.headers.get("content-type") || "").includes("text/html");
      if (response.ok && !isPage) return { kind: "file", src: path, href: path, origin: "project" };
    } catch {
      /* offline: try the browser copy below */
    }
    if (!picked) return { kind: "missing" };
  }

  if (picked) {
    const src = URL.createObjectURL(picked);
    return { kind: "file", src, href: src, origin: "browser", release: () => URL.revokeObjectURL(src) };
  }
  // Opened by double-click: existence cannot be checked, so try the path.
  return { kind: "file", src: path, href: path, origin: "project" };
}

/** Read a video file's length in seconds, or 0 if the browser cannot tell. */
export function readDuration(file) {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = (seconds) => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) ? Math.round(seconds) : 0);
    };
    const timer = setTimeout(() => finish(0), 6000);
    video.preload = "metadata";
    video.onloadedmetadata = () => finish(video.duration);
    video.onerror = () => finish(0);
    video.src = url;
  });
}

/** Count pages in simple PDFs. Returns 0 when the file hides its page objects. */
export async function readPageCount(file) {
  if (file.size > 60 * 1024 * 1024) return 0;
  const text = new TextDecoder("latin1").decode(await file.arrayBuffer());
  if (/\/ObjStm/.test(text)) return 0;
  return (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
}
