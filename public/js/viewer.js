// Reader for PDF notes and player for video lectures.

import { esc, richText, tex, formatDate, formatTime, toast } from "./utils.js";
import { resolveSource } from "./media.js";

export function initViewer({ store, branches, canManage, onEdit }) {
  const dialog = document.querySelector("#viewer");
  const screen = dialog.querySelector("#viewer-screen");
  const details = dialog.querySelector("#viewer-details");
  const heading = dialog.querySelector("#viewer-title");
  const subtitle = dialog.querySelector("#viewer-subtitle");
  const branchById = new Map(branches.map((branch) => [branch.id, branch]));
  let media = null;
  let item = null;
  let request = 0;

  function stop() {
    screen.querySelector("video")?.pause();
    screen.replaceChildren();
    media?.release?.();
    media = null;
  }

  const notice = (title, text, extra = "") =>
    `<div class="screen-note"><span class="empty-symbol">${tex(item.type === "pdf" ? "\\varnothing" : "\\lim_{t \\to \\infty}")}</span><h3>${title}</h3><p>${text}</p>${extra}</div>`;

  function showMedia() {
    const isPdf = item.type === "pdf";
    if (media.kind === "none") {
      screen.innerHTML = isPdf
        ? notice("No file has been added yet", "The title, summary and theorems are shown. Once the PDF is added, you can read it here.")
        : notice("This tutorial is not ready yet", "Its plan and timestamps are listed alongside. Once it is added, it will play here.");
      return;
    }
    if (media.kind === "missing") {
      screen.innerHTML = notice("File not found", `Put the file at this place in the project: <code>${esc(item.source)}</code>`);
      return;
    }
    if (isPdf) {
      // Phones usually cannot show a PDF inside a page.
      if (media.kind === "file" && navigator.pdfViewerEnabled === false) {
        screen.innerHTML = notice(
          "This browser cannot show a PDF inside the page",
          "The button below opens the note in a new tab.",
          `<a class="button button-primary" href="${esc(media.href)}" target="_blank" rel="noopener">Open PDF</a>`,
        );
        return;
      }
      const frame = document.createElement("iframe");
      frame.title = `${item.title} (PDF)`;
      frame.src = media.kind === "embed" ? media.url() : media.src;
      screen.replaceChildren(frame);
      return;
    }
    if (media.kind === "embed") {
      const frame = document.createElement("iframe");
      frame.className = "video-frame";
      frame.title = item.title;
      frame.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = media.url();
      screen.replaceChildren(frame);
      return;
    }
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = media.src;
    video.addEventListener("error", () => {
      if (!video.isConnected) return;
      screen.innerHTML = notice("This tutorial cannot be played", `Check the file path and format. MP4 (H.264) and WebM are the most reliable. <code>${esc(item.source)}</code>`);
    });
    video.addEventListener("timeupdate", () => {
      const marks = [...details.querySelectorAll("[data-seek]")];
      const active = marks.filter((mark) => Number(mark.dataset.seek) <= video.currentTime + 0.25).pop();
      marks.forEach((mark) => (mark === active ? mark.setAttribute("aria-current", "true") : mark.removeAttribute("aria-current")));
    });
    screen.replaceChildren(video);
  }

  function seek(seconds) {
    const video = screen.querySelector("video");
    if (video) {
      video.currentTime = seconds;
      video.play().catch(() => {});
    } else if (media?.kind === "embed" && media.seek) {
      screen.querySelector("iframe").src = media.url(seconds);
    }
  }

  const links = (items) =>
    `<ul class="linked">${items.map((entry) => `<li><button type="button" data-open="${esc(entry.id)}" data-type="${entry.type}">${richText(entry.title)}</button></li>`).join("")}</ul>`;

  function showDetails() {
    const canSeek = media?.kind === "file" || media?.seek;
    const facts = [
      ["Date", formatDate(item.date)],
      ["Semester", esc(item.semester)],
      ["Pages", item.pages ? item.pages : ""],
      ["Length", item.duration ? formatTime(item.duration) : ""],
    ].filter(([, value]) => value);
    const related = item.type === "pdf"
      ? store.all().filter((entry) => entry.type === "video" && entry.linkedPdfs.includes(item.id))
      : item.linkedPdfs.map((id) => store.get(id)).filter(Boolean);
    details.innerHTML = [
      facts.length ? `<dl class="facts">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>` : "",
      item.summary ? `<section><h3>Summary</h3><p>${richText(item.summary)}</p></section>` : "",
      item.theorems?.length ? `<section><h3>Key theorems</h3><ul class="theorems">${item.theorems.map((line) => `<li>${richText(line)}</li>`).join("")}</ul></section>` : "",
      item.timestamps?.length ? `<section><h3>Timestamps</h3><ul class="marks">${item.timestamps.map((mark) => {
        const inner = `<time>${formatTime(mark.t)}</time><span>${richText(mark.label)}</span>`;
        return `<li>${canSeek ? `<button type="button" data-seek="${mark.t}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
      }).join("")}</ul></section>` : "",
      item.notes ? `<section><h3>Narration and visual notes</h3><p>${richText(item.notes)}</p></section>` : "",
      related.length ? `<section><h3>${item.type === "pdf" ? "Tutorials for this note" : "Related PDF notes"}</h3>${links(related)}</section>` : "",
      item.tags.length ? `<p class="tags">${item.tags.map((tag) => `<span>${esc(tag)}</span>`).join("")}</p>` : "",
      media?.origin === "browser" ? `<p class="hint">This file is only in this browser for now. To show it to everyone, put it at <code>${esc(item.source)}</code>.</p>` : "",
      `<div class="actions">
        ${media?.href ? `<a class="button" href="${esc(media.href)}" target="_blank" rel="noopener">Open in a new tab</a>` : ""}
        ${canManage ? `<button type="button" class="button" data-edit>Edit</button>` : ""}
      </div>`,
    ].join("");
  }

  async function open(id) {
    const next = store.get(id);
    if (!next) {
      toast("This item is no longer in the library.");
      return;
    }
    stop();
    item = next;
    const ticket = ++request;
    const branch = branchById.get(item.branch);
    dialog.dataset.type = item.type;
    heading.innerHTML = richText(item.title);
    subtitle.innerHTML = [esc(branch?.name || item.branch), item.subtitle ? `<span>${esc(item.subtitle)}</span>` : ""].filter(Boolean).join(" · ");
    screen.innerHTML = `<p class="loading">Opening…</p>`;
    showDetails();
    if (!dialog.open) dialog.showModal();
    details.scrollTop = 0;
    history.replaceState(null, "", `#item=${encodeURIComponent(id)}`);

    const resolved = await resolveSource(item);
    if (ticket !== request || !dialog.open) {
      resolved.release?.();
      return;
    }
    media = resolved;
    showMedia();
    showDetails();
  }

  dialog.addEventListener("close", () => {
    request++;
    stop();
    if (location.hash.startsWith("#item=")) history.replaceState(null, "", location.pathname + location.search);
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-close]")) {
      dialog.close();
      return;
    }
    const target = event.target.closest("[data-seek], [data-open], [data-edit]");
    if (!target) return;
    if (target.dataset.seek !== undefined) seek(Number(target.dataset.seek));
    else if (target.dataset.open) open(target.dataset.open);
    else {
      const { id } = item;
      dialog.close();
      onEdit(id);
    }
  });

  const openFromHash = () => {
    const match = location.hash.match(/^#item=(.+)$/);
    if (match) open(decodeURIComponent(match[1]));
  };
  window.addEventListener("hashchange", openFromHash);
  openFromHash();

  return { open };
}
