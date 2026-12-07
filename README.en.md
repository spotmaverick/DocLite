# DocLite

A lightweight, focused, Word-style Markdown desktop editor. Built with Electron + React + TypeScript + ProseMirror for editing, reading, formatting, diagramming and exporting local Markdown files.

Current version: `0.4.7` (2026-12-07)

[中文](README.md) | **English** · [Documentation Center](docs/index.html)

## Highlights

- **Multi-file tabs**: a WPS-style tab strip supports one-click new, open, switch, close and overflow scrolling. `File > Open` accepts multiple files and appends them without closing the current document. Tabs show unsaved markers, keep their own undo history and cursor position, and cycle with `Ctrl+Tab`.
- **Four views**: rendered, source, side-by-side and reading; pagination, page setup, zoom and print preview are supported.
- **Word-style ribbon**: a WPS-style three-line **File** entry, Home / Insert / View / Help plus a contextual **Table tools** tab that appears while the cursor is in a table. Right-click the ribbon to configure button labels, group labels, centering, auto-hide, pinning, layout mode and group order.
- **Word-style pagination**: Render stays editable when pagination is on; typing, deleting, undo and selection all happen in the original document, and page count and break offsets are recalculated after every edit. Long lists (including nested lists), tables and code blocks split by line across pages; tables repeat their header on continuation pages and code continues by whole lines without changing the Markdown source. Both panes of a split view remain editable. Each content box has corner margin guides; page numbers sit centered in the footer; double-click the gap between pages to hide it while keeping a precise 3 mm strip on each side and drawing a 3px page-boundary rule through the strip.
- **Same-file dual editing**: rendered, source and reading views split vertically or horizontally, showing two positions in the same file with independent scrolling. In rendered and source splits both panes are editable and share the document, selection and undo history; reading splits stay read-only.
- **Multi-file compare**: either pane can select any open document; diff highlighting and scroll sync are optional. Diff view marks removed blocks red and added blocks green, reports the number of differences, and restores editable source when switched off.
- **Eye-care and dark modes**: eye-care changes only the workspace and paper background while foreground colors stay unchanged. Dark mode also switches the workspace, paper, menus and every scrollbar to dark.
- **Table tools tab**: a WPS-style contextual tab appears when the cursor enters a table, grouped into Table, Rows & columns, Alignment, Data, Select and Table styles; it hides and restores the previous tab when the cursor leaves. Create with an 8×10 grid or custom 1–50 rows/columns; insert rows above/below and columns left/right, delete rows/columns, align columns, sort by column, select row/column/table; Grid, Three-line, Striped and Compact styles plus table width and horizontal placement persist in Markdown metadata.
- **In-place formula and Mermaid editing**: click a formula or diagram in rendered view to open a syntax editor with live preview on the right; syntax errors show a red “Click to fix” marker and recover automatically after correction.
- **Bilingual UI**: follows the system language by default — Simplified Chinese for Greater China (Chinese system language, or region CN/HK/MO/TW), English elsewhere. In Chinese UI, or when Follow system resolves to Chinese, the trigger reads **Languange**; in English UI it reads **语言**. The menu offers 中文, English and Follow system, and the choice is remembered.
- **Find and replace**: works in rendered, source, side-by-side and reading views; case-sensitive, whole-word, previous/next, replace and replace-all.
- **Multiple paste modes**: keep formatting, plain text, Markdown, or image.
- **Markdown enhancements**: Mermaid 11.12.0 diagrams, KaTeX formulas, superscript/subscript, tables, lists, blockquotes and fenced code blocks.
- **Export**: DOCX, DOC, WPS (RTF-compatible), PDF, standalone HTML and TXT; printing and PDF output are supported.
- **Desktop integration**: file open/save, unsaved-change protection, window state, app icon, and a portable data directory for the portable build.

## Repository layout

```text
app/
  electron/        Electron main process and preload
  src/             React renderer, editor, views and styles
  build/icons/     App icons and Windows ICO
  scripts/         Local CDP debugging and screenshot scripts
  package.json     Electron / Vite / ProseMirror dependencies and packaging config
docs/              Design notes, P2/P3 implementation notes and screenshots
README.md          Chinese README
README.en.md       English README
```

`app/node_modules`, `app/dist`, `app/release` and local verification screenshots are not tracked by Git. Installers and portable builds are generated into the local `app/release` directory and are not committed.

## Development

Requirements: Node.js 22+, Windows / macOS / Linux.

```bash
cd app
npm install
npm run dev
```

`npm run dev` starts the Vite dev server and the Electron window together.

## Build and package

```bash
cd app
npm run build
npm run dist
```

`npm run dist` uses electron-builder to produce the Windows installer and portable build under `app/release/`. In an offline or restricted network, prepare an Electron cache first, then package step by step with `electron-builder --dir`, `--win nsis` and `--win portable`. Packaging collects only main-process runtime dependencies; renderer dependencies are bundled into `dist` by Vite and stay in `devDependencies` so they are not duplicated inside `app.asar`.

If electron-builder fails with `Fatal error: Unable to commit changes` while updating exe metadata, the freshly written exe was likely locked briefly by security software. Build `win-unpacked` with `--config.win.signAndEditExecutable=false`, write the version and icon with `rcedit`, then create NSIS and Portable with `--prepackaged release\win-unpacked`.

## Documentation

The [Documentation Center](docs/index.html) detects the system language, lets you switch between Chinese and English manually, and remembers your choice. Every document also has a “中文 / English” link at the top.

> GitHub renders Markdown but does not execute HTML; open `docs/index.html` locally for automatic language selection.

- [P10 0.4.7 editable render pagination and page splits](docs/en/P10-editable-render-pagination-0.4.7.md)
- [P9 0.4.6 pagination splitting for lists, tables and code blocks (its read-only render preview was withdrawn in 0.4.7)](docs/en/P9-pagination-splitting-0.4.6.md)
- [P8 0.4.5 multi-file open and diff compare](docs/en/P8-multi-file-compare-0.4.5.md)
- [P7 0.4.4 dual-pane editing and interaction fixes](docs/en/P7-dual-pane-editing-0.4.4.md)
- [P6 0.4.3 UI consistency and HTML export](docs/en/P6-ui-consistency-0.4.3.md)
- [P5 0.4.2 table tools tab](docs/en/P5-table-tools-tab-0.4.2.md)
- [P5 0.4.1 table menu](docs/en/P5-table-menu-0.4.1.md)
- [P4 0.4.0 multi-file tabs and split view](docs/en/P4-tabs-and-split-0.4.0.md)
- [P3 0.3.9 margin guides and smaller builds](docs/en/P3-pagination-and-size-0.3.9.md)
- [P3 0.3.8 system language support](docs/en/P3-system-language-0.3.8.md)
- [P3 0.3.7 experience improvements](docs/en/P3-experience-0.3.7.md)
- [P3 drawing, formulas, reading, find and export](docs/en/P3-drawing-export.md)
- [P2 views and printing](docs/en/P2-views-and-print.md)
- [Requirements and design v0.2](docs/en/requirements-v0.2.md)
- [Ribbon redesign final notes](docs/en/ribbon-redesign.md)

## License

The project declares the MIT License in `app/package.json`; third-party dependencies keep their own licenses.

