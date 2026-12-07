# P10 Editable Render Pagination & Page Splits · 0.4.7

Version: `0.4.7`  
Date: 2026-12-07

0.4.7 withdraws the read-only render preview introduced in 0.4.6. With “Pagination” enabled, Render mode remains one directly editable ProseMirror document: typing, deleting, undo and selection all happen in the original document, and page breaks are recalculated after every edit. Long lists, tables and code blocks still split by line instead of moving to the next page as a whole.

## Render mode stays editable

![Render mode remains editable with pagination on](P10-可编辑分页-0.4.7.png)

- There is no “preview → Edit” round trip; Render mode is the editor.
- Page backgrounds, margin guides, page numbers and the gap are visual layers only; the body is always the same editable ProseMirror instance.
- The status bar keeps showing “Editing” while paginated, never “Read-only paginated preview”.
- In split view both panes are editable; edits on either side update the other pane and the pagination result.

## Live pagination

- After every document change, top-level blocks, list items, table rows and code lines are measured again; page count, page background heights and break offsets are recomputed.
- Break offsets are injected as scoped CSS rules. The document is not rebuilt, the Markdown source is not modified and undo history is preserved.
- When editing near a page boundary, offsets grow or shrink with the content; the page count decreases when content gets shorter.
- Changing page size, margins, zoom or hiding the inter-page gap reflows immediately.

## Lists and tables across pages

- Top-level lists split by `<li>`; nested lists split by their child items too, so a long nested list inside one top-level item can cross pages.
- Tables split by `tbody` / `tfoot` rows. A transparent top border is injected into the first row of a continuation page, and no cell is cut in half.
- Table headers are repeated on continuation pages with an absolutely positioned header overlay. The editable table itself stays untouched; the overlay ignores pointer and selection events.
- If a table has no `<thead>`, the first data row containing `<th>` is treated as its header.

![A repeated table header on a continuation page; the table stays editable](P10-表格续页-0.4.7.png)

## Code blocks across pages

![A long code block continues on code-line boundaries](P10-代码续页-0.4.7.png)

- A code block remains one editable `code_block` textblock; it is not split into several document nodes.
- A block-level decoration widget is inserted before the first code line that must move to the next page. It occupies the blank band and pushes later lines to the top of the next page.
- The widget never enters the Markdown source, is not copied as text and does not change the code fence language.
- Lines move as whole lines, never cut in the middle. Empty lines, indentation and tabs are preserved.
- If fewer than six code lines fit in the remaining space, the whole block starts on the next page before splitting, avoiding a page ending with one or two code lines.

## Implementation

- `app/src/RenderPages.tsx`: measures the editable natural flow, computes breaks for blocks, list items, table rows and code lines, and renders page backgrounds, page numbers and table-header overlays.
- `app/src/editor/editor.ts`: adds `codePageBreakPlugin`, a block-level widget decoration inside the code block that carries the page band; `setCodePageBreaks()` receives measured breaks.
- `app/src/App.tsx`: maps DOM text-node positions to ProseMirror document positions and updates code breaks in both the primary and split views.
- `app/src/styles.css`: adds `.code-page-break`, which paints the code-block page band with the paper colour.

## Verification

- Weekly report `一周总结49w.md`: 2 pages in Render + Pagination; page 1 has the title and first six top-level list items, page 2 starts at the next section. The document is `contenteditable="true"` and accepts typing directly.
- Long table + 50-line code test: 5 pages; the table repeats its header on continuation pages; the code block starts on page 4 and continues by whole lines between pages 4 and 5.
- 140-line code test: 4 pages with 3 code continuation breaks; the code block stays editable throughout.
- 100 nested list items test: 4 pages; the nested list splits by child item instead of overflowing the page.
- Typing, deleting and undoing after a code page break: text lands correctly, breaks recalculate, and undo restores the original text.
- Turning “Pagination” off removes all code page-break decorations and restores continuous layout.
