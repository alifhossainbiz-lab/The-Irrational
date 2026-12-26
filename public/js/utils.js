// Text, number and maths helpers shared by every module.

/** "1 page", "18 pages" */
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Render one TeX string. Falls back to readable source if KaTeX is missing. */
export function tex(source, displayMode = false) {
  if (window.katex) {
    try {
      return window.katex.renderToString(source, { displayMode, throwOnError: false, errorColor: "#fca5a5" });
    } catch {
      /* fall through to plain source */
    }
  }
  return `<code class="tex-raw">${esc(source)}</code>`;
}

/** Escape user text and render every $...$ or $$...$$ part as maths. */
export function richText(value) {
  return String(value ?? "")
    .split(/(\$\$[^$]+\$\$|\$[^$\n]+\$[.,;:!?)]*)/g)
    .map((part) => {
      if (/^\$\$[^$]+\$\$$/.test(part)) return tex(part.slice(2, -2), true);
      // Keep punctuation on the same line as the formula before it.
      const inline = part.match(/^\$([^$]+)\$([.,;:!?)]*)$/);
      if (inline) return inline[2] ? `<span class="nowrap">${tex(inline[1])}${inline[2]}</span>` : tex(inline[1]);
      return esc(part).replace(/\n/g, "<br>");
    })
    .join("");
}

/** Fill every [data-tex] and [data-rich] element inside a root node. */
export function renderStaticMath(root = document) {
  root.querySelectorAll("[data-tex]").forEach((el) => {
    el.innerHTML = tex(el.dataset.tex);
  });
  root.querySelectorAll("[data-rich]").forEach((el) => {
    el.innerHTML = richText(el.textContent.trim());
  });
}

export const firstFormula = (texts) => {
  for (const text of texts) {
    const match = String(text ?? "").match(/\$\$?([^$]+)\$\$?/);
    if (match) return match[1];
  }
  return "";
};

/** Fold case and invisible joiners so search is forgiving. */
export const searchKey = (value) =>
  String(value).normalize("NFC").replace(/[\u200B-\u200D\uFEFF]/g, "").toLowerCase();

export function formatDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return "";
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

/** "1:02:03", "02:15" or "90" to seconds; null when it is not a time. */
export function parseTime(value) {
  const text = String(value).trim();
  if (!/^\d+(:[0-5]?\d){0,2}$/.test(text)) return null;
  return text.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function download(filename, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

let toastTimer;

/** Short status message, shown above whichever dialog is currently open. */
export function toast(message, action) {
  document.querySelector(".toast")?.remove();
  clearTimeout(toastTimer);
  const node = document.createElement("div");
  node.className = "toast";
  node.setAttribute("role", "status");
  const text = document.createElement("span");
  text.textContent = message;
  node.append(text);
  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "link-button";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      node.remove();
      action.run();
    });
    node.append(button);
  }
  const open = [...document.querySelectorAll("dialog[open]")].pop();
  (open || document.body).append(node);
  toastTimer = setTimeout(() => node.remove(), action ? 8000 : 4500);
}
