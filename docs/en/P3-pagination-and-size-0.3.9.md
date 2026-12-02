# DocLite 0.3.9 Margin Guides & Smaller Builds

[中文](../P3-分页边距与瘦身-0.3.9.md) | **English**

Version: `0.3.9`  
Date: 2026-12-03

This release focuses on paginated-page visuals and distribution size: corner marks show the page margin box, hiding the inter-page whitespace now keeps exactly 3 mm on each side of the page boundary, and the Windows installer and portable build are substantially smaller.

## Page margin corner marks

![Corner margin marks in render mode](../P3-页边距角标-0.3.9.png)

- Render, reading and compare paginated views draw an L-shaped mark at each corner of the content rectangle.
- Marks sit in the margin area, extend 12 px outward and never cover body text. They use a low-contrast accent colour.
- Positions follow the current paper size, orientation and four margins, and update immediately after page setup changes.
- Print preview and `@media print` omit the marks, so exported PDFs do not include guides.

## Hiding the inter-page whitespace to 3 mm

![3 mm page-gap hiding in reading mode](../P3-隐藏页间空白-0.3.9.png)

Let `H` be page height, `CH` the content height, `MT / MB` the top/bottom margins, and `B = 3 mm ≈ 11.34 px`. Hiding the gap no longer removes a fixed gap; it crops each visible page:

| Page | Visible height | Content top |
| --- | --- | --- |
| First | `H - MB + B` | `MT` |
| Middle | `CH + 2B` | `B` |
| Last | `CH + B + MB` | `B` |

- Body text keeps `2B = 6 mm` between pages: 3 mm below the previous content and 3 mm above the next content.
- The first page keeps its full top margin and the last page its full bottom margin; the remaining margins are cropped.
- A single-page document is never cropped.
- If a margin is smaller than 3 mm, that strip shrinks to the available margin so nothing extends past the paper.
- Page numbers shrink to 9 px and sit inside the 3 mm bottom strip. Reading/compare page cards drop their radius and shadow in this mode so pages join seamlessly.
- Double-clicking the inter-page hotspot still toggles the gap. The hidden hotspot is 8 px tall and straddles the two 3 mm strips without covering text.

## Smaller installer and portable build

| Item | 0.3.8 | 0.3.9 | Change |
| --- | --- | --- | --- |
| NSIS installer | 117.96 MB | 79.67 MB | about -32.5% |
| Portable build | 117.53 MB | 79.25 MB | about -32.6% |
| `app.asar` | 169.9 MB | 16.4 MB | about -90.3% |
| `locales` | 55 files / 40.3 MB | 4 files / 1.87 MB | about -95.4% |
| `app.asar` entries | 13,545 | 2,415 | about -82.2% |

> Sizes use 1 MB = 1,000,000 bytes; Windows Explorer calculates MiB but labels it MB, showing about 75.98 and 75.58.

Main measures:

1. Renderer dependencies (React, ProseMirror, Mermaid, KaTeX, markdown-it, lucide-react) are only needed by the Vite build and moved to `devDependencies`. Production dependencies keep only the four modules required by the main process: `html-to-docx`, `html-to-rtf`, `iconv-lite`, `write-file-atomic`.
2. `electronLanguages` is restricted to `zh-CN`, `zh-TW`, `en-US`, `en-GB`, reducing Electron locales from 55 to 4.
3. electron-builder uses `compression: "maximum"` for better NSIS/Portable 7z compression.
4. `build.files` excludes `*.map`, `*.md`, `*.ts`, test/example/docs folders, and packs only the runtime `icon.png` / `icon.ico` instead of 3.7 MB of icon sources.
5. Browser/ESM variants that the main process never loads are also dropped (`html-to-docx`, `html-to-rtf`, `juice`, `jszip`, `ajv`, `pako`, etc.), and the UI uses a 138 KB 256 px icon instead of the 1024 px master.

## Validation

- `npx tsc --noEmit` and `npm run build` pass.
- The packaged app starts normally.
- The portable build starts from an isolated folder and `window.doclite.getVersion()` returns `0.3.9`.
- A real export test ran against the pruned `node_modules`: DOCX 20,289 bytes, RTF 181 bytes, and a GB18030 Chinese round-trip succeeded.
- Render, reading, compare and print preview were checked; print-preview pages contain zero margin marks.
