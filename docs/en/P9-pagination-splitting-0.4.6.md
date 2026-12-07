# P9 Pagination Splitting for Lists, Tables and Code Blocks · 0.4.6

Version: `0.4.6`  
Date: 2026-12-07

> 0.4.7 withdrew the read-only render preview described on this page: Render mode now stays editable and repaginates live. This page is kept as the record of the first pagination-splitting implementation in 0.4.6.

0.4.6 fixes pagination that previously moved whole top-level blocks to the next page. Long lists, tables and code blocks can now split across pages, producing results much closer to Word / WPS continuous pagination. Reading, compare, print and render pagination share the same paginator.

## Render pagination becomes a read-only preview

![Render pagination preview](P9-渲染分页-0.4.6.png)

- Turning on “Pagination” in Render now shows an accurate read-only paginated preview instead of pushing the whole editable document to the next page.
- The preview bar shows “Paginated preview” and the page setup; the “Edit” button returns to continuous render editing.
- In split view the left pane stays paginated while the right pane remains editable; edits on the right update the left pagination live.
- The editable ProseMirror instance stays mounted off-screen, so returning to edit preserves content, undo history and selection.
- The status bar distinguishes “Read-only paginated preview” from “Left paginated preview”.

## Lists across pages

- Root `<ul>` / `<ol>` elements split at their direct `<li>` items; each page re-wraps the items in a list and preserves class, style and other attributes.
- Ordered lists adjust `<ol start>` from the first item on each page, keeping numbering continuous.
- Nested lists move with their top-level list item; a single top-level item is not split internally.
- Short lists still lay out as a whole; pagination happens only when the list exceeds the page content height.

## Tables across pages

![Repeated table header on a continuation page](P9-表格续页-0.4.6.png)

- Tables split at `<tr>` rows; continuation pages repeat `<thead>`, so the header is not limited to page 1.
- When there is no `<thead>`, the first row containing `<th>` is treated as the header and repeated.
- Table class, `<colgroup>`, `<tbody>` attributes and cell contents are preserved; header rows are not counted as body rows twice.
- A cell is never cut in the middle; a row moves to the next page only when it cannot fit as a whole.

## Code blocks across pages

![Code continuation keeps complete lines](P9-代码续页-0.4.6.png)

- Code blocks split at logical lines; each line becomes a `.paged-code-line` span, and continuation pages re-wrap `<div class="code-block-view"><pre>`, so no line is cut in half.
- Empty lines keep their original height; indentation, spaces and tabs are preserved.
- A single extremely long line is chunked every 240 characters into display lines, preventing it from overflowing a page card.
- Short code blocks (no line break and under 240 characters) still lay out as a whole.

## Unified paginator

- New `app/src/pagination.ts` splits rendered HTML into list-item, table-row and code-line fragments.
- A hidden measurement container tests candidate heights; a new page starts only when content exceeds the page content height, using the same font, line height and content width as the page card.
- `PagedDocument` reading, compare and print cards call `paginateRenderedHtml()`; Render pagination preview reuses the same `ReadOnlyPreview`.
- Mermaid is hydrated before measuring so diagram size is stable, then hydrated again in the final pages.
- If pagination throws, it falls back to one full page instead of blocking the document.

## Verification notes

- User weekly report `一周总结49w.md`: page 1 contains the title plus the first 6 top-level list items; page 2 continues the remaining list. The old “page 1 only has the title” result is gone.
- Long-table + 50-line code test: 5 pages; the table repeats its header on pages 2 and 3, the code block continues on pages 4 and 5, and no page card overflows.
- 140-line code test: 4 pages split as 41 / 44 / 44 / 11 lines.
- 4000-character single-line code test: 2 pages; the line becomes 10 + 7 display lines with no page overflow.
- Reading, compare, print and Render pagination preview all use the same rules; `npm run build` passes.
