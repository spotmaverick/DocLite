# DocLite P3 · Drawing, Formulas, Reading, Find and Export (v0.3.6)

[中文](../P3-绘图与导出-说明.md) | **English**

> English edition of the Chinese original. Verification details are summarized; the Chinese document is the authoritative record.

Date: 2026-12-02
App: DocLite (`doc-lite`, `com.doclite.app`)
Installer: `app/release/DocLite-Setup-0.3.6.exe`
Portable: `app/release/DocLite-Portable-0.3.6.exe`

## 1. What this release adds

### 1.1 Page cards and gaps (0.3.6)

- Rendered mode no longer draws dashed page guides over the text. It draws real page-card backgrounds, page-number labels and inter-page hot zones below the editable paper; the document remains one editable flow.
- `RenderPages` measures page height, content-box height and top-level block positions, then uses dynamic `nth-child` styles to push blocks that would cross a page boundary to the next page. Offsets already applied are subtracted during measurement to avoid double counting.
- Page cards use the same `--paper`, `--shadow`, top-right “Page N” label and A4 content box as reading mode. The text layer sits above the page frame and the inter-page hot zone sits on top, so page lines never cross text.
- The gap is 22px by default. Double-click the gap to hide it to an 8px transparent hot zone; double-click again to restore. State is stored in `localStorage['doclite.pageGapHidden']`.
- Reading and side-by-side pagination use the same `PagedDocument` gaps and share the same setting.

### 1.2 Eye-care only affects the content area

- The old implementation set `document.body.dataset.theme = 'eye'`, turning the title bar, ribbon and status bar green.
- Now `body` stays `light` and only `main.workspace` gets `data-theme="eye"`.
- Eye-care variables for paper, text and source background apply only to the workspace; menus, title bar, ribbon and status bar keep the light shell.
- Dark/light/follow-system still apply to `body`; eye-care is a local override.

### 1.3 Ribbon display and layout

Right-click the ribbon to open a customization menu:

- show/hide ribbon;
- show/hide button labels;
- center ribbon buttons;
- auto-hide ribbon;
- pin (disable auto-hide);
- layout: Standard / Compact / Two rows;
- group order: Default / Edit first / Styles first.

Settings are stored in `localStorage['doclite.ribbonView']` with defaults `showLabels:true`, `center:false`, `autoHide:false`, `pinned:true`, `layout:'standard'`, `order:'default'`.

- Auto-hide triggers one second after the pointer leaves the ribbon; entering the ribbon or opening the context menu cancels the timer.
- Auto-hide and pin are mutually exclusive; enabling auto-hide unpins.
- Hiding button labels sets buttons to 40×32px; Compact uses 42×44px; Two rows allows group wrapping and scrolls within 172px.
- Centering centers each group's content.
- Group order uses flex `order` without changing DOM order.

### 1.4 Find and replace

- `FindBar`: `Ctrl/Cmd+F` opens find, `Ctrl/Cmd+H` opens find+replace, `Escape` closes. A Find group is added to the Home ribbon.
- Supports case-sensitive, whole-word, match count, previous/next, Enter / Shift+Enter, replace current and replace all.
- Search target follows the view:
  - rendered: ProseMirror document;
  - source: `sourceText` and textarea selection;
  - side-by-side: switchable source/rendered; source is replaceable, rendered is read-only;
  - reading: visible text in page cards only.
- Highlighting uses the Chromium CSS Highlight API (`CSS.highlights` key `doclite-find`); source mode also draws `.find-source-hit` bars per line in `.source-code`.
- Reading/side-by-side search only walks visible page cards and skips hidden editors, `style`, `script` and `svg` internals, so Mermaid SVG style strings are not counted.
- Scrolling targets the ProseMirror top-level block rather than the whole container, fixing overshoot when jumping to a match.
- The bar is fixed below the ribbon (`top:158px`, `right:22px`) and no longer covers ribbon buttons.

### 1.5 Paste modes

The Clipboard group adds a paste-mode dropdown: Keep formatting / Plain text / Markdown / Image. Stored in `localStorage['doclite.pasteMode']`, default `rich`.

- `rich`: native ProseMirror HTML paste; keeps web/Word styling.
- `plain`: reads `text/plain`; single-line inserts text, multi-line uses paragraphs and `hard_break`, no HTML styling.
- `markdown`: prefers `text/markdown`, otherwise `text/plain`, parsed by `parseMarkdown` into a ProseMirror `Slice`; supports headings, lists and other Markdown structures.
- `image`: reads image files from clipboard `items`, converts with `FileReader.readAsDataURL`, inserts an inline image with `alt="Pasted image"`.
- Image mode only affects rendered-content paste; source textarea keeps native text paste.

### 1.6 Source fonts and Markdown syntax coloring (0.3.5)

- The source view and the source pane of side-by-side mode add a Source Font dropdown: monospace Consolas, Microsoft YaHei, SimSun, KaiTi and system serif. Stored in `localStorage['doclite.sourceFont']`.
- The textarea editing model is unchanged; a transparent textarea sits over a syntax-highlight layer. Both share font, size, line height and padding, and scroll in sync.
- `sourceHighlight.ts` colors line by line: H1–H6 use blue, purple, cyan, amber, rose and gray; heading markers and heading text are distinguished. Links and URLs, inline code, bold, italic, strikethrough, quotes, list markers, tables, horizontal rules, formulas, HTML comments and fenced code blocks have separate colors.
- All source text is HTML-escaped before coloring; `<`, `>` and `&` are never executed. Documents over 300,000 characters skip coloring.
- Dark theme overrides heading, link and code colors; eye-care lowers saturation while keeping hierarchy.
- Page guides are drawn on the highlight layer and scroll with the source.

### 1.7 Mermaid: official mermaid.js 11.12.0 (verified in 0.3.5)

- Engine is the official npm package `mermaid`, pinned to `11.12.0`; repository `https://github.com/mermaid-js/mermaid`, MIT.
- `package-lock.json` resolves to `https://registry.npmmirror.com/mermaid/-/mermaid-11.12.0.tgz`, a mirror of the official tarball. `src/editor/mermaid.ts` imports `mermaid` directly; no custom replacement or third-party wrapper.
- Initialization: `startOnLoad:false`, `securityLevel:'strict'`, `htmlLabels:false`, `suppressErrorRendering:true`; theme follows light/dark/eye-care.

### 1.8 Portable build (0.3.5)

- `build.win.target` keeps `nsis` and adds `portable`; the portable build is a single `DocLite-Portable-0.3.5.exe` that runs without registry writes or shortcuts.
- On first run, the main process checks `PORTABLE_EXECUTABLE_DIR` and points `userData` / `sessionData` to `DocLiteData` beside the executable. Settings, source font, page setup and cache travel with the exe. If the directory is read-only, it falls back to the default Electron user data directory.
- The installer does not set this variable, so its data stays in the system default directory and does not mix with the portable build.
- Verified by copying the portable exe to a temp directory: `DocLiteData` is created; setting `doclite.sourceFont=kai`, closing and reopening keeps KaiTi.

### 1.9 Pagination and page setup (0.3.4)

- All four views add a Page group in the View tab: Pagination toggle and Page Setup…; the File menu also exposes Page Setup.
- Page setup supports A4/A5/Letter, portrait/landscape and four margins in mm; default A4 portrait, 25.4mm margins. Conversion uses 96 dpi.
- Page setup is stored in `localStorage['doclite.pageSetup']` and is not written to Markdown; the pagination toggle is stored in `localStorage['doclite.pagination']`.
- In 0.3.4 rendered mode drew page guides; 0.3.6 replaced them with page-card backgrounds.
- Reading, side-by-side and print preview use `PagedDocument`: top-level HTML block positions generate fixed-size page cards with independent margins and “Page N” labels. Headings, tables and Mermaid diagrams do not split across pages.
- Print preview and PDF export share the same page cards; printing waits for pagination. `@page` size follows page setup; margins come from page-card padding, and Electron prints with zero margins.
- The Page Setup dialog offers a content-box preview, Restore Defaults and Apply; changing paper or orientation refreshes all four views and print preview.

### 1.10 App icon 0.3.4: bone fixed, mirrored text tilted right

- The bone layer keeps 0.3.3's square blue background and 45° clockwise diagonal bone, scaled 1.10× and center-cropped without changing its position or outline.
- The oracle-bone character “文” is mirrored horizontally, then rotated 20° clockwise and scaled to 180% of the 0.3.3 height (1224px).
- Strokes outside the bone surface are clipped by the bone mask; shadow, ink color and edge highlight keep 0.3.3 parameters.
- Regenerated `build/icons/icon.png`, `icon.ico` (16/24/32/48/64/128/256), multi-size PNGs, `docs/小文-应用图标.png` and `docs/图标-尺寸预览.png`.

### 1.11 App icon 0.3.3: square diagonal bone with one character (historical)

- Background changed to a pure blue right-angled square, removing the 0.3.2 rounded mask.
- The oracle-bone fragment is rotated about 45° clockwise and scaled to 1.10×; cracks and uneven edges are preserved.
- Only one oracle-bone “文” remains, upright, not rotated with the bone. Height increased from about 600 to 680 and shifted slightly down-right.
- Final icon is 1024×1024 RGB square; `icon.ico` has seven sizes. Title bar, taskbar, installer and About use the same assets.
- At 64px the bone and upright character are recognizable; at 32px the outline remains; at 16px the blue background and ivory fragment dominate.

### 1.12 Unsaved-change protection

- The main process tracks `hasUnsavedChanges`; closing a window with unsaved content shows a native dialog with Save and Close / Don't Save / Cancel.
- Save and Close tells the renderer to save first; after success the renderer calls `confirmClose()`.
- New, Open, second-instance Open, File → Exit and the custom close button all use the same confirmation. Native File → Open sends `app:request-open` first, avoiding a file dialog before the discard prompt.
- Dirty state is based on `savedTextRef`, not “any edit happened”; undoing back to the saved content restores Ready. Reading mode also shows Unsaved.
- A new empty document is titled `Untitled.md`, not `Example.md`.

### 1.13 Electron security and URL allowlist

- `BrowserWindow.sandbox` changed from `false` to `true`; `contextIsolation: true` and `nodeIntegration: false` remain.
- `src/editor/url.ts`: `safeHref` allows only `http`, `https`, `mailto` and safe relative paths; `safeImageSrc` allows image `data:`, `http`, `https`, `file` and safe relative paths. `javascript:` and similar protocols are rejected.
- Schema, Markdown parsing and link/image insertion all use the allowlist; invalid links do not create a link mark, invalid images show a placeholder.
- Mermaid `securityLevel` changed from `loose` to `strict` and `htmlLabels` is off.
- `dialog:open` and `dialog:save-as` catch exceptions; `readFile`, `openFile` and `saveFileAs` show renderer-side errors instead of unhandled rejections.
- External links are opened only for `http/https`; in-app navigation blocks non-local `file://` addresses.

### 1.14 Editor command and structure fixes

- Link insertion now uses `insertText` followed by `addMark`, fixing “text inserted but no link”.
- `insertRule` no longer calls `$from.before(1)` at the top level, avoiding a crash.
- `toggleQuote` supports arbitrary nesting; bullets and numbering convert without incorrect nesting.
- `insertTable` inserts after the current top-level block, avoiding a table inside a table cell.

### 1.15 Print / PDF timing

- `waitForPaint()` (double `requestAnimationFrame`) waits for paint, `hydrateMermaid` and `document.fonts.ready` before print preview and PDF export.
- No longer relies only on a fixed 220ms timer; `doPrint` waits for rendering.
- Print preview forces white paper; on-screen Mermaid follows `--paper`, so dark themes no longer produce white blocks.

### 1.16 Dialogs, keyboard and menus

- Escape closes insert/export dialogs, About and print preview. Dialogs have `role="dialog"`, `aria-modal`, `aria-label`, a focus trap and focus restoration.
- Export dialog focuses its first button on open; print preview follows dialog semantics.
- Clicking Home/Insert/View/Help collapses the File menu; a global `pointerdown` listener closes it when clicking outside.
- Title bar supports double-click maximize/restore; tool buttons, shortcuts, window controls, collapse button and source textarea have `aria-label`.
- Group drag handles have `role="separator"`, `tabIndex` and Left/Right arrow resizing.

### 1.17 Theme and visuals

- `.app-badge` corner radius is 0 to match the square icon.
- New `--on-accent` fixes primary-button contrast in dark themes; new `--warning` gives Unsaved the right warning color in dark/eye-care.
- Added `focus-visible` for textarea, placeholders for invalid links/images and focus styles for group drag handles.
- About and Help read the version from `window.doclite.getVersion()`; 0.3.5 shows `v0.3.5 · P3 Pagination and Source`.

### 1.18 Mermaid text diagrams

- Official `mermaid` 11.12.0 (MIT), imported directly from npm.
- Supports fenced ` ```mermaid ` blocks and Insert → Diagram with Mermaid source.
- In rendered mode a Mermaid block shows “diagram + editable source”: diagram above, source below; double-click the source to edit.
- Reading mode and print preview show only the diagram.
- Supports flowcharts, sequence diagrams, class diagrams, state diagrams, Gantt charts and more; theme follows light/dark/eye-care.
- Syntax errors show an error message in the diagram area while the source remains editable.

### 1.19 Superscript, subscript and formulas

- Superscript: select text and click Superscript, or type `^text^`; HTML `<sup>` is supported.
- Subscript: select text and click Subscript, or type `~text~`; HTML `<sub>` is supported.
- Inline formula: `$E = mc^2$`, rendered by KaTeX.
- Block formula: `$$ ... $$` on its own line, centered.
- Insert → Formula inserts an inline or block formula; edit LaTeX in the source afterwards.

### 1.20 Reading mode

- The old “Preview mode” is renamed “Reading mode” in view switching, status bar and help.
- Read-only paper view reusing the same rendered output; supports zoom, print and export.
- The right pane title in side-by-side mode is “Rendered result”, not “Preview”.

### 1.21 View zoom

- All four views support 50%–250% zoom; buttons and Ctrl+wheel step by 10%.
- Toolbar Zoom Out / Percentage / Zoom In apply to the current view; side-by-side applies to the pane under the pointer.
- Each side-by-side pane has its own zoom controls.
- `Ctrl + wheel` zooms the current view or the pane under the pointer.
- Zoom levels are stored in `localStorage['doclite.zooms']` and restored after restart.

### 1.22 Multi-format export

`File → Export as…` offers five formats:

| Format | Implementation | Notes |
| --- | --- | --- |
| `.docx` | `html-to-docx` | Real Office Open XML; keeps headings, lists, tables, code blocks and basic styles |
| `.doc` | `html-to-rtf` → RTF | Compatible document Word/WPS can open |
| `.wps` | Same, `.wps` extension | RTF-compatible file for WPS Writer, not native WPS binary |
| `.pdf` | Electron `webContents.printToPDF` | A4, white background, layout, KaTeX formulas and Mermaid graphics preserved |
| `.txt` | UTF-8 plain text | Markdown markers removed; tables become tab-separated text |

The default export name uses the current Markdown filename; unsaved documents use `Untitled.docx`, `Untitled.pdf`, etc.

## 2. Verification summary

- `npx tsc --noEmit` and `npm run build` pass. 0.3.6 main bundle: `dist/assets/index-CHKNHEnd.js`, 1,331.59 kB (gzip 415.81 kB).
- Rendered mode: sample document splits into 2 pages; page frame ≈1122.5px, paper ≈2267px, gap 22px. Page 1 and page 2 screenshots confirm page lines do not cross text and a crossing heading is pushed to page 2.
- Gap double-click: rendered 22px → 8px → 22px; reading mode also 22 → 8 → 22; page-card 2 top edge moves from 1319px to 1305px; `doclite.pageGapHidden` writes `1/0`.
- Eye-care: `body[data-theme=light]`, `main.workspace[data-theme=eye]`; body background `rgb(238,241,245)`, ribbon `rgb(255,255,255)`, workspace `rgb(198,220,200)`; menus and title bar stay light.
- Ribbon menu: show/hide labels, centering, auto-hide, pin, Standard/Compact/Two rows, Default/Edit first/Styles first all work; settings written to `doclite.ribbonView`.
- Find: rendered `Mermaid` = `1/3`; reading = `1/4`; source “快速体验” selects characters 83–87 with one line highlight; side-by-side rendered = `1/4`.
- Replace: rendered current match `1/3` → `1/2`; source replace-all keeps count `1/4` and the line highlight; reading disables replace and shows “Preview is read-only”.
- Paste: plain text `PASTE_PLAIN_测试\n第二行` creates one paragraph (`PASTE_PLAIN_测试<br>第二行`); Markdown `# 粘贴标题\n- 第一项\n- 第二项` creates an H1 and a list; a 1×1 PNG inserts as a `data:image/png;base64` inline image with `alt='Pasted image'`; restored to `rich` afterwards.
- Packaged `release/win-unpacked/DocLite.exe`: FileVersion/ProductVersion `0.3.6.0`, description “DocLite”, product “DocLite”, company “Wang Guan”; `window.doclite.getVersion()` returns `0.3.6`.
- Installer: `DocLite-Setup-0.3.6.exe`, 117,914,068 bytes; blockmap 123,831 bytes; version 0.3.6; SHA256 `E945197BF03CD1D5299AB12E355F8041A704775923F1E40ADDAB7812E8DD2884`.
- Portable: `DocLite-Portable-0.3.6.exe`, 97,252,704 bytes; version 0.3.6; creates `DocLiteData` in a temp directory; `getVersion()` returns `0.3.6`; SHA256 `0DB9BADCBF93F6673539CC2DA9CF0C9E8A98A58B2792D8DC5FB573DA52D1C0C4`.
- Help shows `v0.3.6 · P3 Page Cards and Find`. 0.3.5 installers, portable build and old screenshots are kept as history.
- 0.3.5 verification remains valid: source font switching, Markdown coloring, official Mermaid 11.12.0, reading/print page cards, export and unsaved protection did not regress.

<details>
<summary>0.3.5 verification record (historical)</summary>

- `npx tsc --noEmit` and `npm run build` pass; bundle `dist/assets/index-DtVp6YlI.js`.
- Source font dropdown shows five items, default monospace Consolas; switching to SimSun keeps the textarea and highlight layer font stacks aligned; `scrollTop` stays 360.67 on both layers.
- Syntax colors verified: H1 blue, H2 purple; tables, lists, formulas, fenced code, comments and bold each have distinct colors; `strong` nodes contain text without `**`; selection 0–40 characters remains visible; inserting “测试” updates the highlight and marks the document unsaved.
- Side-by-side source pane shows the font dropdown and highlight layer; 120% source / 100% rendered layout is correct.
- Official Mermaid check: `node_modules/mermaid/package.json` name `mermaid`, version `11.12.0`, repository `mermaid-js/mermaid`, MIT; lockfile resolves to the npmmirror tarball; source imports `mermaid` directly.
- Packaged reading mode: 2 pages; page 2 shows two Mermaid SVG flowcharts without error cards; screenshot `docs/P3-Mermaid-0.3.5.png`.
- Electron source starts with `sandbox: true`; preload and all IPC work.
- Reading mode with pagination: A4 portrait sample splits into 2 pages; page boundaries fall between top-level blocks; formulas and Mermaid do not split.
- Print preview matches page cards; page numbers sit inside the card at top-right, not over the toolbar; print CSS adds per-page rules for `.page-card`.
- `printToPDF` export `check-print-pdf-probe.pdf`: 2 pages, A4 portrait 594.96 × 841.92 pt, white background, 25.4mm margins, formulas and Mermaid correct.
- A4 landscape, A5 and Letter use the same `pageMetrics`; A4 landscape reading sample splits into 4 pages; status bar shows “A4 Landscape · Paginated”.
- New icon `build/icons/icon.ico` is 139,630 bytes; 64px still shows the mirrored tilted glyph; 32/16px show the blue background and ivory bone.
- Packaged `release/win-unpacked/DocLite.exe` starts with version `0.3.5.0`, description “DocLite”; title bar and Help show 0.3.5 and the icon.
- Help version card `v0.3.5 · P3 Pagination and Source`; old 0.3.4 About screenshot kept as history.
- Unsaved marker appears after input; Ctrl+Z back to saved content restores Ready.
- Closing an unsaved document shows the native “Unsaved changes” dialog; Cancel keeps the window.
- Inserting `javascript:alert(1)` is rejected with a message; `https://example.com` creates a real `<a href>`.
- `safeHref` / `safeImageSrc` reject control-character bypasses such as `java\nscript:` and `java\tscript:`; a 21MB temp file returns “File too large (21.0 MB), current limit is 20 MB”.
- Mermaid `strict` renders flowcharts and `sequenceDiagram` without errors; dark theme no longer produces white Mermaid blocks.
- Installer `DocLite-Setup-0.3.5.exe`, 117,745,541 bytes; blockmap 123,521 bytes; SHA256 `4A39A6BB9230AAB2F8C5AA208EBFAB904948F65D4C54A952321E609808B82EE5`.
- Portable `DocLite-Portable-0.3.5.exe`, 97,156,537 bytes; SHA256 `6F6CA027EB394AA2AB0E0E9E043AD289A2DCB730823F2DBFF560ABAE3D926E47`; version 0.3.5, same icon as installer.
- Portable from a temp directory creates `DocLiteData`; `doclite.sourceFont=kai` survives restart, confirming settings, cache and source font live beside the exe.
- Installer and portable both report version `0.3.5`, description “DocLite - Lightweight Markdown Desktop Editor”, author “Wang Guan”; 0.3.4 installer kept as history.

</details>

## 3. Known boundaries

- `.doc` and `.wps` are RTF-compatible documents, not Word 97-2003 binary or native WPS formats. Native formats would need an additional converter.
- In DOCX/DOC/WPS, Mermaid is kept as “caption + source” and formulas as LaTeX text; only PDF contains the rendered graphics and formulas.
- TXT loses fonts, colors, formula layout and graphics.
- PDF and print support A4/A5/Letter, portrait/landscape and four margins; pagination uses top-level blocks as the smallest unit. A single block taller than a page (very long table, very tall Mermaid diagram) is clipped; long tables do not repeat headers.
- Rendered and source editing views use “editable paper + real page-card background”; ProseMirror remains one document, and page cards/pushes are visual margins and dynamic styles, not Markdown structure changes. Reading, side-by-side and print preview use independent page-card pagination.
- Double-click hiding the gap leaves an 8px transparent hot zone, not a zero gap.
- Find caps at 5,000 matches; reading/side-by-side only search visible page-card text, not SVG internals or hidden editors.
- Ribbon Two-row layout wraps at group level, not free button-level drag sorting; group order has three presets and buttons keep their in-group order.
- Pasted images are inline images without compression, resize handles or editing; Markdown paste keeps only structures supported by the parser, and complex mixed HTML clipboards may lose formatting.
- Eye-care only covers the content area; the shell stays light. A combined “dark shell + eye-care content” mode is not implemented.
- Page setup is a per-machine preference, not saved in the Markdown header; document-level page setup could be added as hidden metadata.
- Source mode still uses the P2 raw-slice strategy; blank lines between blocks may be compressed after switching views.
- Source fonts are fixed to five choices; other system fonts and “follow UI font” are not offered.
- Source over 300,000 characters skips coloring; editing and saving still work.
- Syntax highlighting is a lightweight line-based implementation; deeply nested quotes, complex table escapes and multi-line JSX may be only partially colored. The source and edits are unaffected.
- The portable build is “portable data”, not native no-extract execution: electron-builder still extracts to a temp directory at launch, and `DocLiteData` stays beside the exe. If the exe is in a read-only location, data falls back to the default user data directory.
- Neither installer nor portable build is code-signed; Windows SmartScreen may warn on first run.
- The source editor keeps `html: true` parsing, but raw HTML nodes are displayed as source and not executed. A stricter tag allowlist could be added later.
- `file:save` / `file:read` IPC still accept renderer-supplied paths without a path allowlist; current mitigation relies on `contextIsolation`, `sandbox`, URL allowlists and Mermaid strict mode.
- `readFileInfo` has a 20MB per-file limit and shows “File too large” instead of reading into memory; very large files would need streaming/chunked reads.
- Complex Mermaid diagrams may render slowly on first paint; Gantt, class and state diagrams have not all been regression-tested on 0.3.3 hardware.

## 4. Key files

- `app/src/App.tsx` — view modes, reading, zoom, formula/diagram dialogs, export dialog, About, unsaved confirmation and focus management.
- `app/src/RenderPages.tsx` — editable paper page-card background, page numbers, inter-page hot zones and dynamic push styles.
- `app/src/FindBar.tsx` — find/replace panel, multi-target selection, CSS Highlight and source line highlights.
- `app/src/SourceEditor.tsx` — transparent textarea, highlight layer, source font dropdown and scroll sync.
- `app/src/sourceHighlight.ts` — source font definitions, `localStorage` and line-by-line Markdown coloring.
- `app/src/pageSetup.ts` — page size, orientation, margins, 96 dpi conversion and preference reading.
- `app/src/PagedDocument.tsx` — page cards for reading, side-by-side and print; 0.3.6 adds inter-page hot zones.
- `app/src/PageGuides.tsx` — legacy 0.3.4–0.3.5 page-guide overlay; no longer referenced by `App.tsx` in 0.3.6, kept for history.
- `app/src/styles.css` — Mermaid, KaTeX, superscript/subscript, source palette, zoom, export dialog, page cards and print pagination, theme variables, find bar, gaps, ribbon layout and accessibility.
- `app/src/editor/url.ts` — link and image protocol allowlist.
- `app/src/editor/schema.ts` — formula atom node, superscript/subscript marks and allowlisted link/image DOM output.
- `app/src/editor/markdown.ts` — formula, superscript/subscript and safe link parsing/serialization.
- `app/src/editor/commands.ts` — superscript/subscript, Mermaid, formula, link, table, quote and list commands.
- `app/src/editor/editor.ts` — Mermaid CodeBlockNodeView, editor mount and four paste modes.
- `app/src/editor/mermaid.ts` — Mermaid initialization, strict security, theme and error handling.
- `app/src/editor/exporters.ts` — export HTML cleanup and plain-text generation.
- `app/electron/main.js` — window close protection, DOCX/RTF/PDF/TXT IPC, white window background and navigation blocking; portable `DocLiteData` path.
- `app/electron/preload.js` — window, file, export and version APIs.
- `app/build/icons/` — 1024 square icon, ICO and 16–256 multi-size PNGs (0.3.4 mirrored tilted glyph).
- `app/package.json` — version 0.3.6, exact `mermaid` 11.12.0, `nsis` and `portable` targets.
- `app/release/DocLite-Setup-0.3.6.exe` — Windows installer.
- `app/release/DocLite-Setup-0.3.6.exe.blockmap` — installer blockmap.
- `app/release/DocLite-Portable-0.3.6.exe` — single-file portable build.
- `docs/小文-应用图标.png` — 1024 square icon copy.
- `docs/图标-尺寸预览.png` — icon size comparison.
- `docs/P3-页卡渲染-0.3.6.png` — 0.3.6 rendered page 1.
- `docs/P3-页卡第二页-0.3.6.png` — 0.3.6 gap and page 2.
- `docs/P3-查找-0.3.6.png` — 0.3.6 find highlight.
- `docs/P3-功能区菜单-0.3.6.png` — 0.3.6 ribbon context menu.
- `docs/P3-护眼-0.3.6.png` — 0.3.6 eye-care content area.
- `docs/P3-绿色版-0.3.6.png` — 0.3.6 portable first launch.
- `docs/P3-关于-0.3.6.png` — 0.3.6 Help version card.
- `docs/P3-源码高亮.png` — 0.3.5 source syntax highlighting.
- `docs/P3-Mermaid-0.3.5.png` — 0.3.5 reading-mode Mermaid flowchart.
- `docs/P3-阅读模式.png` — 0.3.3 reading mode.
- `docs/P3-关于.png` — 0.3.3 About dialog.
- `docs/P3-打印示例.pdf` — white A4 print sample.
