# P5 Table Menu · 0.4.1

Version: `0.4.1`  
Date: 2026-12-03

0.4.1 turns the former one-line table bar into a complete table menu covering creation, row and column editing, selection, sorting, styles and properties. The UI keeps the Word/WPS ribbon plus contextual toolbar structure without adding a separate sidebar.

## Creating a table

“Insert → Table” now opens a size picker instead of inserting a fixed 3×3 table:

![Table creation menu](P5-表格创建-0.4.1.png)

- An 8×10 grid previews the size on hover; clicking a cell inserts immediately.
- Custom size: rows and columns each accept 1–50, then click Insert.
- Grid, Three-line, Striped and Compact can be chosen at creation time.
- The table is inserted after the current block and the cursor lands in the first header cell.
- The first row remains the GFM header; later row operations do not move the header into the data area.

## Table toolbar

When the cursor enters any cell, the table toolbar appears below the ribbon:

![Table toolbar](P5-表格工具条-0.4.1.png)

The toolbar is organized into six groups:

| Group | Actions |
| --- | --- |
| Rows / columns | Insert row above, insert row below, insert column left, insert column right |
| Delete | Delete current row, delete current column |
| Alignment | Align current column left, center, right |
| Sort | Sort by current column ascending / descending, with numeric detection |
| Select | Select current row, current column, whole table |
| Style | Grid, Three-line, Striped, Compact, one-click switching |
| Table | Open table properties, delete table |

Details:

- When the cursor is in the header row, “Insert row above” is disabled so an empty header cannot push the real header into the data area.
- Sorting only reorders body rows and keeps the header first; numeric columns sort numerically, other columns use locale-aware text order.
- Row / column / table selection creates a ProseMirror cell selection, ready for delete, alignment or copy.
- In a narrow window the toolbar scrolls horizontally instead of wrapping and squeezing buttons.

## Table properties

Click “Properties” to open the table properties dialog:

![Table properties](P5-表格属性-0.4.1.png)

- **Style**: Grid, Three-line, Striped, Compact, each with a thumbnail and a short use case.
- **Width**: Full page width / Fit content.
- **Horizontal position**: Left, Center, Right. Choosing Center or Right automatically switches to fit-content width so the placement is visible.
- Changes apply to the current table immediately and are written to Markdown metadata.

## Markdown persistence

Table style, table-level alignment and width are stored in an invisible comment before the table:

```markdown
<!-- doclite-table: style=striped; align=center; width=auto -->
| Module | Owner | Progress |
| --- | :---: | ---: |
| Table creation | Wang Guan | 100% |
```

- Default values (Grid, Left, Full width) produce no comment, keeping the Markdown clean.
- Column alignment still uses the GFM delimiter row (`:---`, `:---:`, `---:`), so other Markdown tools keep recognizing it.
- The comment is invisible in ordinary Markdown previews; other editors show a normal grid table and no syntax error.
- When DocLite reopens the file, the comment is attached to the immediately following table and restores style and placement.

## Compatibility and boundaries

- This release keeps GFM tables as the data model and does not expose merge / split cells. Merged structures cannot be represented by standard GFM rows and columns; writing them would lose cells on save or reopen, so a misleading “Merge” button was deliberately avoided.
- Column-width dragging is not enabled, avoiding pixel widths that distort across fonts and page widths. Table width uses the semantic “Full width / Fit content” settings instead.
- Table styles are DocLite enhancement metadata and do not change table content. Removing the comment simply restores the default grid style.
- PDF / print / reading modes share the same table classes, so styles stay consistent. DOCX export preserves table content; DocLite-only zebra and three-line visuals follow Word's own table styling.

## Verification checklist

- 8×10 grid and custom 1–50 sizes insert correctly.
- All four styles match in edit, reading and print preview.
- Width and horizontal placement combine correctly in the properties dialog.
- Row/column insert and delete, column alignment, sorting, and row/column/table selection work.
- After saving Markdown and reopening, style, table alignment, width and column alignment are restored.
- Default styles add no comment; non-default styles add exactly one comment line.

