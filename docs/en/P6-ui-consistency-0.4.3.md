# P6 UI Consistency & HTML Export · 0.4.3

Version: `0.4.3`  
Date: 2026-12-03

0.4.3 fixes four inconsistencies in the ribbon: the file entry, the table tools tab, the language menu and the export formats. The top bar now follows WPS more closely, and HTML export is added.

> From 0.4.4 the language trigger shows the opposite UI language; see [P7 Dual-Pane Editing & Interaction Fixes](P7-dual-pane-editing-0.4.4.md).

## File entry

![File entry and language button](P6-界面统一-0.4.3.png)

- The file entry changes from a solid blue button to a WPS-style entry: a three-line icon plus **File**, using normal text color on a transparent background.
- Hovering or opening the file menu shows a light background and an accent underline instead of a blue block.
- The file menu and language menu are mutually exclusive: opening one closes the other.

## Table tools tab

- The `Table2` icon before **Table tools** is removed, matching the other first-level tabs (Home / Insert / View / Help).
- Automatic appearance, restore-on-leave, groups and all table actions are unchanged.

## Language selection

![Language menu](P6-语言菜单-0.4.3.png)

- The trigger always reads **Language/语言** instead of flipping between English and 中文 with the current UI language.
- The menu contains **中文 / English / Follow system** and keeps the check mark on the active choice; Follow system also shows the resolved language.
- UI copy still switches between Chinese and English; the trigger stays bilingual so the language entry is always easy to find.

## HTML export

![HTML export](P6-HTML导出-0.4.3.png)

- The export dialog adds **HTML page (.html)** between PDF and Plain text.
- The result is a standalone HTML file with embedded styling that opens directly in a browser.
- Headings, paragraphs, lists, quotes, code blocks, tables and the four table styles, superscript/subscript, images and clickable links are preserved.
- Formulas are written as native browser MathML with no external KaTeX stylesheet; Mermaid is kept as a source code block.
- For saved documents, a `<base>` element keeps relative image paths resolving from the original document folder.

## Verification

- `npm run build` passes; Vite reports 4824 modules.
- At 1280px, the file entry, language button and table tools tab fit without horizontal overflow.
- Clicking a table cell shows the Table tools tab with no icon before the text.
- The language trigger always reads `Language/语言`; the menu contains 中文, English and Follow system.
- Saving HTML from the export dialog produces a file that opens independently in Chrome with tables, formulas, lists and code blocks intact.

## Boundaries

- HTML export keeps document content and basic layout; it does not reproduce DocLite's paper pagination, margin guides or print preview chrome.
- Mermaid exports as a source block and is not executed in the HTML file.
- Merged/split cells and pixel column-width dragging remain unsupported, for the same GFM reasons as 0.4.1 and 0.4.2.
