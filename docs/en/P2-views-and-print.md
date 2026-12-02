# P2 Views, Printing and Icons (v0.2.0)

[中文](../P2-视图与打印-说明.md) | **English**

> English edition of the Chinese original, which documents the v0.2.0 milestone.

Date: 2026-11-30
App: DocLite (`doc-lite`, `com.doclite.app`)

## 1. What this milestone adds

### View modes

- **Rendered**: editable ProseMirror paper.
- **Source**: full-screen Markdown textarea; input parses immediately and synchronizes the hidden editor and static preview.
- **Side-by-side**: editable source on the left, static rendered preview of the same document on the right; updates as you type.
- **Preview**: read-only paper view reusing the shared static HTML.

### Split view and scroll sync

- **Vertical split**: left/right with a vertical divider; horizontal scrolling synchronizes proportionally.
- **Horizontal split**: top/bottom with a horizontal divider; vertical scrolling synchronizes proportionally.
- A sync toggle can turn synchronization off. When on, it synchronizes both `scrollTop` and `scrollLeft` proportionally and uses a reentrancy lock to prevent two-way jitter.
- Vertical split is the default; split direction and sync toggle are not persisted.

### Printing and print preview

- **Print preview**: fixed overlay + A4 paper (794 × 1123 CSS px), using the same static document as Preview.
- **Direct print**: opens the print preview layer first, then calls the main-process `window:print`, using the system print dialog, A4 and background printing.
- **Print CSS**: `@media print` keeps only the paper, hiding app toolbars and background; table headers repeat across pages; code blocks, images and tables avoid splitting where possible.
- A hidden Electron window running `printToPDF` verified that the PDF contains only document content, with no app UI.

### Help and About

- Help becomes a real ribbon tab with Shortcuts, About DocLite and Version groups.
- The About dialog includes the app icon, version 0.2.0, author, technology stack, MIT license, description and copyright line.
- The author is temporarily “**DocLite Team**”; to personalize it, replace the author field and copyright line in `App.tsx`.
- `Esc` closes About and print preview.

### App icon

- Uses an **oracle-bone turtle plastron** silhouette: rounded top, wide shoulders, slightly narrowed waist, two-lobed bottom and a central notch; the surface has a central seam, scute boundaries and fine cracks.
- Blue gradient bone surface, light blue outline, ivory oracle-bone characters “小” and “文” in the center.
- Source: `app/build/icons/icon.svg`.
- Generated: `icon.png` (1024, transparent), `icon.ico` (16/24/32/48/64/128/256 multi-size) and PNGs at each size.
- Integrated into the title-bar brand badge, window icon, taskbar, packaged exe, installer and shortcuts; the NSIS desktop shortcut is named “DocLite”.

## 2. Verification record

- `npx tsc --noEmit` passes.
- `npm run build` passes.
- Switching rendered/source/side-by-side/preview mounts and hides views correctly.
- Vertical split: source `scrollLeft` 120 / 131 vs preview `scrollLeft` 40 / 44, confirming horizontal sync.
- Horizontal split: source `scrollTop` 150 / 307 vs preview `scrollTop` 282.7 / 579, confirming vertical sync.
- Typing `# 源码测试标题 / 正文 **加粗** 内容。` in source and switching to preview refreshes the heading and bold text correctly.
- Print preview A4 paper is 794 × 1123 CSS px; hidden-window `printToPDF` output contains only document content.
- Extracted and checked `DocLite.exe` and `resources/icon.ico` from the installer; both use the turtle-plastron icon.

## 3. Known boundaries

- The right pane in side-by-side mode is a read-only rendered preview; making both sides editable would need a dual-editor focus and sync strategy.
- Print does not yet offer headers, footers, page numbers, paper size or margins, and the system print dialog is not automatically tested (it blocks automation).
- Split direction and sync toggle are not persisted; restart returns to vertical split + sync on.
- macOS `.icns` is not generated yet; the mac build config points to PNG and should be completed for cross-platform packaging.
- On this machine the installer was built with a local Electron directory and mirror because GitHub downloads timed out and rcedit hit a file lock; a normal network allows `npm run dist` directly.

## 4. Key files

- `app/src/App.tsx` — view modes, source editing, split view, print and About.
- `app/src/styles.css` — eye-care palette, split/preview/print/About styles.
- `app/electron/main.js` — window icon, print IPC and single instance.
- `app/build/icons/icon.svg` — turtle-plastron vector source.
- `app/scripts/render-icon.js` — SVG → PNG → ICO.
- `app/release/DocLite-Setup-0.2.0.exe` — Windows installer.
