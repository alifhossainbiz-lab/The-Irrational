// Content manager: item list, add/edit form, export, import and reset.

import { esc, richText, plural, parseTime, formatTime, formatDate, download, toast } from "./utils.js";
import { isSafeSource } from "./storage.js";
import { localFiles, readDuration, readPageCount, resolveSource } from "./media.js";
import { SAMPLES } from "./samples.js";

const FOLDERS = { pdf: "assets/pdfs/", video: "assets/videos/" };
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const lines = (value) => value.split("\n").map((line) => line.trim()).filter(Boolean);

export function initManager({ store, branches }) {
  const dialog = document.querySelector("#manager");
  const form = dialog.querySelector("#item-form");
  const listPanel = dialog.querySelector("#panel-list");
  const field = form.elements;
  const branchById = new Map(branches.map((branch) => [branch.id, branch]));
  let editing = null;
  let pickedFile = null;

  const typeOf = () => (field.type.value === "video" ? "video" : "pdf");
  const warnIfVolatile = (persistent) => {
    if (!persistent) toast("This browser is not letting the site save data. Download the JSON before you close the page.");
    return persistent;
  };

  /* ---------- tabs ---------- */

  function showTab(name) {
    dialog.querySelectorAll("[data-panel]").forEach((button) => button.setAttribute("aria-pressed", button.dataset.panel === name));
    dialog.querySelectorAll(".panel").forEach((panel) => { panel.hidden = panel.id !== `panel-${name}`; });
    dialog.querySelector(".panels").scrollTop = 0;
    if (name === "list") renderList();
    if (name === "data") renderData();
  }

  /* ---------- list ---------- */

  function renderList() {
    const items = store.all();
    const hasSamples = items.some((item) => item.sample);
    listPanel.innerHTML = items.length
      ? `<ul class="rows">${items.map((item) => `<li data-type="${item.type}">
          <div><strong>${richText(item.title)}</strong>
            <span><i>${item.type === "pdf" ? "PDF" : "Tutorial"}</i> ${esc(branchById.get(item.branch)?.name || item.branch)}${item.date ? `, ${formatDate(item.date)}` : ""}${item.sample ? " (Sample)" : ""}</span></div>
          <button type="button" class="button small" data-edit="${esc(item.id)}">Edit</button>
          <button type="button" class="button small danger" data-delete="${esc(item.id)}">Delete</button>
        </li>`).join("")}</ul>
        ${hasSamples ? `<p class="hint">Samples are only for testing. <button type="button" class="link-button" data-remove-samples>Remove all samples</button></p>` : ""}`
      : `<div class="empty">
          <h3>The library is still empty</h3>
          <p>Add your first note or tutorial. To see the site with content first, add the samples; one click removes them later.</p>
          <div class="actions">
            <button type="button" class="button button-primary" data-panel="form">Add new</button>
            <button type="button" class="button" data-add-samples>Add samples</button>
          </div>
        </div>`;
  }

  function addSamples() {
    if (warnIfVolatile(store.addSamples(SAMPLES))) toast(`Added ${plural(SAMPLES.length, "sample")}.`);
  }

  /* ---------- form ---------- */

  function setError(name, message) {
    const input = field[name];
    const note = form.querySelector(`[data-error="${name}"]`);
    note.textContent = message || "";
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function clearErrors() {
    form.querySelectorAll("[data-error]").forEach((note) => setError(note.dataset.error, ""));
  }

  function syncType() {
    const type = typeOf();
    form.dataset.type = type;
    field.file.accept = type === "pdf" ? "application/pdf,.pdf" : "video/mp4,video/webm,.mp4,.webm";
    field.source.placeholder = type === "pdf" ? "assets/pdfs/limits.pdf" : "assets/videos/limits.mp4";
    form.querySelector("#file-label").textContent = type === "pdf" ? "Choose a PDF file" : "Choose a video file";
    form.querySelector("#source-hint").textContent = type === "pdf"
      ? "A project path or an https:// link. Leave this empty to add the file later."
      : "A project path, or a YouTube, Vimeo or Drive link. Leave this empty if the tutorial is not ready.";
  }

  function syncPreview() {
    form.querySelectorAll("[data-preview]").forEach((node) => {
      const value = field[node.dataset.preview].value;
      node.innerHTML = /\$[^$]+\$/.test(value) ? richText(value) : "";
    });
  }

  function syncLinkOptions(selected = []) {
    const pdfs = store.all().filter((item) => item.type === "pdf");
    form.querySelector("#link-options").innerHTML = pdfs.length
      ? pdfs.map((pdf) => `<label class="check"><input type="checkbox" name="linked" value="${esc(pdf.id)}"${selected.includes(pdf.id) ? " checked" : ""}><span>${richText(pdf.title)}</span></label>`).join("")
      : `<p class="hint">Once the library has PDF notes, you can link them here.</p>`;
  }

  function fillForm(item, defaults = {}) {
    form.reset();
    clearErrors();
    editing = item;
    pickedFile = null;
    form.querySelector("#file-status").textContent = "";
    const value = item || { type: defaults.type || "pdf", branch: defaults.branch || "", date: today() };
    field.type.value = value.type;
    for (const name of ["title", "subtitle", "branch", "date", "semester", "source", "summary", "notes"]) field[name].value = value[name] || "";
    field.pages.value = value.pages || "";
    field.duration.value = value.duration ? formatTime(value.duration) : "";
    field.theorems.value = (value.theorems || []).join("\n");
    field.timestamps.value = (value.timestamps || []).map((mark) => `${formatTime(mark.t)} ${mark.label}`).join("\n");
    field.tags.value = (value.tags || []).join(", ");
    form.querySelector("#form-heading").textContent = item ? "Edit" : "New content";
    form.querySelector("#form-submit").textContent = item ? "Save changes" : "Add to library";
    form.querySelector("#form-new").hidden = !item;
    syncLinkOptions(value.linkedPdfs);
    syncType();
    syncPreview();
  }

  async function onPickFile() {
    const file = field.file.files[0];
    if (!file) return;
    const type = typeOf();
    const valid = type === "pdf" ? /\.pdf$/i.test(file.name) : /\.(mp4|webm)$/i.test(file.name);
    const status = form.querySelector("#file-status");
    if (!valid) {
      field.file.value = "";
      pickedFile = null;
      status.textContent = type === "pdf" ? "This is not a PDF. Choose a .pdf file." : "Choose an .mp4 or .webm video.";
      return;
    }
    pickedFile = file;
    field.source.value = FOLDERS[type] + file.name;
    setError("source", "");
    if (!field.title.value) field.title.value = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    status.innerHTML = `Selected: <code>${esc(file.name)}</code> (${(file.size / 1048576).toFixed(1)} MB). You can view it in this browser. To show it to everyone, put it in <code>${FOLDERS[type]}</code> under the same name.`;
    if (type === "pdf") {
      const pages = await readPageCount(file).catch(() => 0);
      if (pages && pickedFile === file && !field.pages.value) field.pages.value = pages;
    } else {
      const seconds = await readDuration(file);
      if (seconds && pickedFile === file && !field.duration.value) field.duration.value = formatTime(seconds);
    }
  }

  function readForm() {
    clearErrors();
    const type = typeOf();
    const problems = [];
    const fail = (name, message) => {
      setError(name, message);
      problems.push(name);
    };
    const item = {
      ...(editing || {}),
      type,
      title: field.title.value.trim(),
      subtitle: field.subtitle.value,
      branch: field.branch.value,
      date: field.date.value,
      semester: field.semester.value,
      source: field.source.value.trim(),
      summary: field.summary.value,
      tags: field.tags.value.split(/[,،\n]/).map((tag) => tag.trim()).filter(Boolean),
    };
    if (!item.title) fail("title", "Enter a title.");
    if (!item.branch) fail("branch", "Choose a branch.");
    if (!isSafeSource(item.source)) fail("source", "Enter a project path (assets/...) or a link that starts with https://.");
    if (type === "pdf") {
      const pages = field.pages.value.trim();
      if (pages && !/^\d+$/.test(pages)) fail("pages", "Enter the page count as a number, such as 18.");
      item.pages = Number(pages) || 0;
      item.theorems = lines(field.theorems.value);
    } else {
      const duration = field.duration.value.trim() ? parseTime(field.duration.value) : 0;
      if (duration === null) fail("duration", "Enter the length as minutes:seconds, such as 12:30.");
      item.duration = duration || 0;
      item.notes = field.notes.value;
      item.timestamps = [];
      for (const line of lines(field.timestamps.value)) {
        const [, time, label] = line.match(/^(\S+)\s*(.*)$/);
        const t = parseTime(time);
        if (t === null || !label) {
          fail("timestamps", `Fix this line: "${line}". Write the time first, then the topic, such as 02:15 Definition of a limit.`);
          break;
        }
        item.timestamps.push({ t, label: label.replace(/^[-–:]\s*/, "") });
      }
      item.linkedPdfs = [...form.querySelectorAll('[name="linked"]:checked')].map((box) => box.value);
    }
    if (problems.length) {
      field[problems[0]].focus();
      return null;
    }
    return item;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const draft = readForm();
    if (!draft) return;
    let fileKept = true;
    if (pickedFile && draft.source === FOLDERS[draft.type] + pickedFile.name) {
      try {
        await localFiles.put(draft.source, pickedFile);
      } catch {
        fileKept = false;
      }
    }
    const wasEditing = Boolean(editing);
    const { item, persistent } = store.save(draft);
    fillForm(null, { type: item.type, branch: item.branch });
    showTab("list");
    if (!warnIfVolatile(persistent)) return;
    if (!fileKept) toast(`The details are saved, but the browser could not store the file. Put it at ${item.source}.`);
    else toast(wasEditing ? "Changes saved." : "Added to the library.");
  });
  form.addEventListener("change", (event) => {
    if (event.target.name === "type") {
      syncType();
      if (pickedFile) {
        pickedFile = null;
        field.file.value = "";
        field.source.value = "";
        form.querySelector("#file-status").textContent = "";
      }
    }
    if (event.target.name === "file") onPickFile();
  });
  form.addEventListener("input", (event) => {
    if (form.querySelector(`[data-error="${event.target.name}"]`)?.textContent) setError(event.target.name, "");
    syncPreview();
  });

  /* ---------- data ---------- */

  async function renderData() {
    const changes = store.localChanges();
    dialog.querySelector("#change-status").textContent = changes
      ? `This browser has ${plural(changes, "change")} that the permanent file does not. Nobody else can see ${changes === 1 ? "it" : "them"}.`
      : "This browser matches the permanent file.";
    dialog.querySelector("#reset-local").disabled = !changes;

    const box = dialog.querySelector("#file-check");
    const locals = store.all().filter((item) => item.source && !/^https?:/i.test(item.source));
    if (!locals.length) {
      box.innerHTML = `<p class="hint">No content uses a project file yet.</p>`;
      return;
    }
    if (location.protocol === "file:") {
      box.innerHTML = `<ul class="files">${locals.map((item) => `<li><code>${esc(item.source)}</code></li>`).join("")}</ul><p class="hint">To check that the files are in place, run the site on a local server.</p>`;
      return;
    }
    const rows = await Promise.all(locals.map(async (item) => {
      const media = await resolveSource(item);
      media.release?.();
      const [state, label] = media.origin === "project" ? ["ok", "In the project"]
        : media.origin === "browser" ? ["warn", "Only in this browser"] : ["bad", "Not found"];
      return `<li><code>${esc(item.source)}</code><span class="state ${state}">${label}</span></li>`;
    }));
    box.innerHTML = `<ul class="files">${rows.join("")}</ul>`;
  }

  async function importFile(input) {
    const file = input.files[0];
    if (!file) return;
    const status = dialog.querySelector("#import-status");
    const mode = dialog.querySelector('[name="import-mode"]:checked').value;
    try {
      const result = store.importData(JSON.parse(await file.text()), mode);
      status.textContent = `Imported ${plural(result.added, "item")}.${result.skipped ? ` Skipped ${plural(result.skipped, "item")} with no title or type.` : ""}`;
      warnIfVolatile(result.persistent);
    } catch (error) {
      status.textContent = error instanceof SyntaxError
        ? "The file could not be read. It is not valid JSON."
        : "No usable content was found in the file. Choose a JSON file downloaded from here.";
    }
    input.value = "";
  }

  /** First press asks, second press within four seconds acts. */
  function confirmPress(button, run) {
    if (button.dataset.armed) {
      clearTimeout(Number(button.dataset.armed));
      delete button.dataset.armed;
      button.textContent = button.dataset.label;
      run();
      return;
    }
    button.dataset.label = button.textContent;
    button.textContent = "Sure? Press again";
    button.dataset.armed = setTimeout(() => {
      delete button.dataset.armed;
      button.textContent = button.dataset.label;
    }, 4000);
  }

  dialog.querySelector("#import-file").addEventListener("change", (event) => importFile(event.target));

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    const target = event.target.closest("button");
    if (!target) return;
    const data = target.dataset;
    if ("close" in data) dialog.close();
    else if (data.panel) showTab(data.panel);
    else if (data.edit) {
      fillForm(store.get(data.edit));
      showTab("form");
    } else if (data.delete) {
      const undo = store.remove(data.delete);
      if (editing?.id === data.delete) fillForm(null);
      toast("Deleted.", { label: "Undo", run: undo });
    } else if ("addSamples" in data) addSamples();
    else if ("removeSamples" in data) {
      store.removeSamples();
      toast("All samples removed.");
    } else if (target.id === "form-new") fillForm(null, { type: typeOf() });
    else if (target.id === "export-js") {
      download("initial-content.js", store.exportJS(), "text/javascript");
      toast("Downloaded initial-content.js. Put it in the data/ folder.");
    } else if (target.id === "export-json") {
      download(`the-irrational-${today()}.json`, store.exportJSON(), "application/json");
    } else if (target.id === "reset-local") {
      confirmPress(target, () => {
        store.resetLocal();
        toast("Browser changes discarded.");
      });
    }
  });

  store.subscribe(() => {
    if (!dialog.open) return;
    if (!listPanel.hidden) renderList();
    if (!dialog.querySelector("#panel-data").hidden) renderData();
    const checked = [...form.querySelectorAll('[name="linked"]:checked')].map((box) => box.value);
    syncLinkOptions(checked);
  });

  field.branch.innerHTML = `<option value="">Choose a branch</option>${branches.map((branch) => `<option value="${esc(branch.id)}">${esc(branch.name)}</option>`).join("")}`;
  fillForm(null);
  localFiles.prune(new Set(store.all().map((item) => item.source).filter(Boolean)));

  return {
    addSamples,
    open({ panel = "list", type, branch, editId } = {}) {
      if (editId) fillForm(store.get(editId));
      else if (type) fillForm(null, { type, branch });
      if (!dialog.open) dialog.showModal();
      showTab(editId || type ? "form" : panel);
    },
  };
}
