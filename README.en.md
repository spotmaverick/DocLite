# DocLite

A lightweight, focused, Word-style Markdown desktop editor. Built with Electron + React + TypeScript + ProseMirror for editing, reading, formatting, diagramming and exporting local Markdown files.

Current version: `0.3.8` (2026-12-02)

[中文](README.md) | **English** · [Documentation Center](docs/index.html)

## Highlights

- **Four views**: rendered, source, side-by-side and reading; pagination, page setup, zoom and print preview are supported.
- **Word-style ribbon**: Home / Insert / View / Help tabs. Right-click the ribbon to configure button labels, group labels, centering, auto-hide, pinning, layout mode and group order.
- **Editable page cards**: rendered view shows A4/A5/Letter page-card backgrounds consistent with reading view; page numbers sit centered in the footer at a larger size; double-click the gap between pages to hide or restore it.
- **Draggable split view**: drag the divider in side-by-side mode, double-click to restore 46%, fine-tune with arrow keys, and the position is remembered.
- **Eye-care mode**: only the workspace and paper background change; foreground colors for text, tables, code blocks, links and diagrams stay unchanged.
- **In-place formula and Mermaid editing**: click a formula or diagram in rendered view to open a syntax editor with live preview on the right; syntax errors show a red “Click to fix” marker and recover automatically after correction.
- **Bilingual UI**: follows the system language by default — Simplified Chinese for Greater China (Chinese system language, or region CN/HK/MO/TW), English elsewhere. Switch manually from the right side of the Help tab; the choice is remembered and can be reset to “Follow system”.
- **Find and replace**: works in rendered, source, side-by-side and reading views; case-sensitive, whole-word, previous/next, replace and replace-all.
- **Multiple paste modes**: keep formatting, plain text, Markdown, or image.
- **Markdown enhancements**: Mermaid 11.12.0 diagrams, KaTeX formulas, superscript/subscript, tables, lists, blockquotes and fenced code blocks.
- **Export**: DOCX, DOC, WPS (RTF-compatible), PDF and TXT; printing and PDF output are supported.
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

`npm run dist` uses electron-builder to produce the Windows installer and portable build under `app/release/`. In an offline or restricted network, prepare an Electron cache first, then package step by step with `electron-builder --dir`, `--win nsis` and `--win portable`.

## Documentation

The [Documentation Center](docs/index.html) detects the system language, lets you switch between Chinese and English manually, and remembers your choice. Every document also has a “中文 / English” link at the top.

> GitHub renders Markdown but does not execute HTML; open `docs/index.html` locally for automatic language selection.

- [P3 0.3.8 system language support](docs/en/P3-system-language-0.3.8.md)
- [P3 0.3.7 experience improvements](docs/en/P3-experience-0.3.7.md)
- [P3 drawing, formulas, reading, find and export](docs/en/P3-drawing-export.md)
- [P2 views and printing](docs/en/P2-views-and-print.md)
- [Requirements and design v0.2](docs/en/requirements-v0.2.md)
- [Ribbon redesign final notes](docs/en/ribbon-redesign.md)

## License

The project declares the MIT License in `app/package.json`; third-party dependencies keep their own licenses.
