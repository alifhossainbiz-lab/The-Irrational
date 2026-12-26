# The Irrational

A static website for university mathematics: PDF lecture notes and tutorials. No build step, no database, no internet connection needed: Three.js, KaTeX and all fonts are included in `vendor/`.

## 1. Run it

- **Quickest:** extract the ZIP and double-click `index.html`.
- **Local server (recommended):** in the project folder run `npx serve .` and open the address it prints. Without Node.js, use `python -m http.server 8000` and open `http://localhost:8000`. Python's server cannot jump to the middle of a tutorial; everything else works.

Browsers keep separate storage for the double-clicked page and for each server address, so add content the same way each time.

## 2. Add PDFs and tutorials

1. Put PDFs in `assets/pdfs/` and tutorial files in `assets/videos/` (MP4 with H.264, or WebM).
2. Open **Content manager > Add and edit**.
3. Pick the file, enter a title and branch, then press **Add to library**. The path is filled in for you.

YouTube, Vimeo, Google Drive and other `https://` links also work. Leave the path empty for a tutorial that is not ready yet; its plan and timestamps still show. Write maths between dollar signs, e.g. `$\int_0^1 x\,dx$`.

You can also edit `data/initial-content.js` by hand. The top of that file has a full example of each type. Inside that file every TeX backslash must be doubled: `"$\\sqrt{2}$"`.

## 3. Make browser changes permanent

New items live in your browser's `localStorage` (picked files in IndexedDB) until you publish them:

1. Open **Content manager > Data and backup** and download `initial-content.js`.
2. Replace `data/initial-content.js` with it.
3. Check the files are in `assets/`. The **File status** list on the same screen shows any that are missing.
4. Upload the folder to any static host, such as GitHub Pages, Netlify or Cloudflare Pages.

JSON export and import are for backups and for moving work between computers. They contain the details only, not the PDF or tutorial files.

## 4. Hide editing on the public site

Set `"showManager": false` in `data/initial-content.js`, then open the site with `?manage` at the end of the address when you need the manager. This is not a password, but visitors can only ever change their own browser's copy.

## 5. Samples

In an empty library, **Try it with samples** adds four test items. **Remove all samples** in the manager's list takes them away again.

## 6. Folder structure

```
the-irrational/
├── index.html
├── README.md
├── css/styles.css
├── js/
│   ├── app.js          entry point
│   ├── hero.js         hero controls and running digits
│   ├── scene3d.js      Three.js scene
│   ├── scene2d.js      drawing used when WebGL is unavailable
│   ├── curves.js       torus, Lorenz and icosahedron mathematics
│   ├── library.js      tabs, branches, search, cards, empty states
│   ├── viewer.js       PDF reader and tutorial player
│   ├── manager.js      add, edit, delete, import, export
│   ├── storage.js      data file + localStorage
│   ├── media.js        file and link handling
│   ├── sqrt2.js        interactive √2 chart
│   ├── samples.js      sample items
│   ├── utils.js        maths, numbers, dates
│   └── app.file.js     generated; used only for double-click opening
├── data/initial-content.js   your permanent library and branches
├── assets/pdfs/
├── assets/videos/      tutorial files
└── vendor/             Three.js, KaTeX, fonts (with licences)
```

## 7. Changing the code

Edit the files in `js/` and refresh; a local server uses them directly. The double-click version uses `js/app.file.js`, so rebuild it after code changes:

```bash
npx esbuild js/app.js --bundle --minify --format=iife --charset=utf8 --outfile=js/app.file.js
```

You never need this for content changes.

To add a branch, add a line to `branches` in `data/initial-content.js`.
