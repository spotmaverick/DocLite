# DocLite 0.3.7 Experience Improvements

[中文](../P3-体验改造-0.3.7.md) | **English**

> English edition of the Chinese original.

Version: `0.3.7`  
Date: 2026-12-02

This release builds on the 0.3.6 page cards, find/replace and ribbon, and completes seven experience improvements.

## 1. Footer page numbers

- Page numbers in rendered pagination and reading page cards are now centered in the paper footer by default, not shown at the top-right.
- Font size increased from 10px to 12px; the label uses the current language's “第 N 页 / Page N” format.
- The number sits in a separate label layer above the page card, so text and tables cannot cover it.

![Footer page numbers](../P3-页脚页码-0.3.7.png)

## 2. Draggable split divider

- The split divider in side-by-side mode adds a 6px hot zone and `col-resize` / `row-resize` cursors.
- Supports pointer dragging, double-click to restore 46%, arrow-key fine-tuning, and saves the ratio to local `localStorage`.
- Vertical and horizontal splits calculate their own available range, keeping at least 28% and at most 72% for each side.

![Draggable split](../P3-可拖动分屏-0.3.7.png)

## 3. Eye-care changes only paper and background

- `[data-theme='eye']` overrides only `--bg` and `--paper`; body text, borders, code blocks, table headers, links and selection keep their light-theme values.
- Removed eye-care overrides for links, selection, headings and the source backdrop.
- Mermaid's light theme now uses a neutral gray-blue palette and keeps the same colors in eye-care mode.

![Eye-care mode](../P3-护眼-0.3.7.png)

## 4. Click-to-edit formulas and Mermaid

- In rendered mode, clicking a formula (inline or block) or a Mermaid diagram opens a syntax editor on the right.
- The editor provides live KaTeX / Mermaid preview; edits are written back to the document node through a ProseMirror transaction.
- Formulas use KaTeX `throwOnError` for strict validation; Mermaid uses `mermaid.render` to detect errors.
- On a syntax error, the node shows a red border and red text:
  - `【公式语法错误，点击修正】`
  - `【Mermaid 语法错误，点击修正】`
- Once the syntax is valid, the error card disappears automatically and the formula or diagram renders again.

![Formula error](../P3-公式错误-0.3.7.png)

![Formula editor](../P3-公式编辑-0.3.7.png)

![Mermaid editor](../P3-Mermaid编辑-0.3.7.png)

## 5. Bilingual UI

- A language menu is added to the right side of the Help tab; in Chinese mode the button shows `English`, and in English mode it shows `中文`.
- Covers the title bar, ribbon, context menu, status bar, find/replace, page setup, print preview, About, insert dialogs and the syntax editor.
- Composite strings such as page numbers, margins and pagination status switch with the language; `document.documentElement.lang` and `localStorage` stay in sync.

![English UI](../P3-英文界面-0.3.7.png)

## 6. Show ribbon group names

- The ribbon context menu adds an independent item “显示功能分组名 / Show ribbon group names”.
- Turning it off hides the group labels at the bottom of the ribbon (Mode / Page / Split / Display / Output / Zoom) without affecting button text or behavior.
- The setting is persisted through `doclite.ribbonView` and is on by default.

![Hidden group labels](../P3-隐藏分组名-0.3.7.png)

## 7. Packaging and release

- Version bumped to `0.3.7`.
- Windows targets: NSIS installer and Portable build.
- Artifact names use English:
  - `DocLite-Setup-0.3.7.exe` (117,954,913 bytes)
  - `DocLite-Portable-0.3.7.exe` (117,532,527 bytes)
- The portable build was started in an isolated temporary directory: it created `DocLiteData`, the ribbon, page cards and Help worked, and the version card showed `v0.3.7 · 体验改造版`.
- Both installer and portable report file version `0.3.7` with the embedded app icon.
- Both artifacts were published to GitHub Release `v0.3.7`.

![Portable launch](../P3-绿色版-0.3.7.png)

![Version card](../P3-版本-0.3.7.png)

SHA256:

```text
DocLite-Setup-0.3.7.exe
7933D8A939150BD7CD8352EFFB977A8E5204BD33DE6FD378FDB04D7589A3325B

DocLite-Portable-0.3.7.exe
A3B9F2247C3C655F2030DF9BD3A7C26EA008A6962891BEB54986FB5EBFAFC61B
```

## Verification

| Item | Result |
| --- | --- |
| TypeScript | `npx tsc --noEmit` passes |
| Vite build | `vite build` in `npm run dist` passes |
| Footer page numbers | Rendered pagination and reading cards both centered at the bottom, 12px, aligned with the paper center |
| Split drag | Dragging changes `flexBasis` to 35.2344% and persists; double-click restores 46% |
| Eye-care colors | `--bg #c6dcc8`, `--paper #cfe8cc`; `--text #1f2328`, `--code-bg #f6f8fa` and table header `rgb(241,244,249)` unchanged |
| Formula error and fix | Error card appears; clicking opens the right editor; fixing `\frac{1}{2}` clears the error node |
| Mermaid error and fix | Error card appears; clicking opens the editor with preview; after fixing, `.mermaid-failed=0` and the SVG returns |
| Bilingual | Chinese shows `English`, English shows `中文`; tabs, status bar, page numbers and group names switch together |
| Group-name toggle | After turning off, `.rgroup-label` has `display:none`; buttons and behavior unaffected |
| Packaging | Installer, portable and blockmap generated; portable launch and version resources verified |
