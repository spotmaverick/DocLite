# P5 Table Tools Tab · 0.4.2

Version: `0.4.2`  
Date: 2026-12-03

0.4.2 turns the floating table toolbar below the ribbon into a first-level contextual **Table tools** tab. The interaction follows WPS: the tab appears and activates automatically when the cursor enters a table, then disappears when the cursor leaves.

## Interaction

![Table tools tab](P5-表格工具标签-0.4.2.png)

- When the cursor enters any cell, a **Table tools** tab appears between **View** and **Help** and is selected automatically.
- Clicking Home / Insert / View / Help temporarily leaves the table tools tab; the tab stays available and can be reopened with one click.
- When the cursor leaves the table, the tab disappears and the previous tab is restored.
- Table tools are available in rendered view only; source, compare preview and reading views do not show the tab.
- At a 1280px window width, all table groups fit without horizontal scrolling in both Chinese and English.

## Groups

| Group | Contents |
| --- | --- |
| Table | Current size, table properties, delete table |
| Rows & columns | Row above/below, delete row; column left/right, delete column |
| Alignment | Align current column left, center or right |
| Data | Sort current column ascending or descending |
| Select | Select current row, current column or the whole table |
| Table styles | Grid, Three-line, Striped and Compact |

Details:

- Buttons prevent default focus on `mousedown` so using the ribbon does not lose the table selection.
- “Row above” stays disabled on the header row to avoid creating an empty header.
- Sorting, selection, styles and properties behave exactly as in 0.4.1.
- “Table properties” opens the existing dialog and applies changes immediately.

## Relationship to 0.4.1

- The 0.4.1 creation grid, custom 1–50 rows/columns, four styles, row/column editing, sorting, selection, properties and Markdown metadata persistence are unchanged.
- The 0.4.1 floating toolbar is no longer rendered; its actions moved into the `TableRibbon` component and the ribbon panel.
- The second horizontal bar above the document is gone, returning about 33px of vertical editing space.

See [P5 Table Menu · 0.4.1](P5-table-menu-0.4.1.md) for creation, properties and persistence details.

## Verification

- `npm run build` passes; Vite reports 4824 modules.
- At 1280px, Chinese and English table groups fit without horizontal overflow.
- Clicking a table cell opens and selects the Table tools tab; clicking a body paragraph hides it and restores Home.
- Inserting a row below from the ribbon changes the table from 4 to 5 rows.
- Switching to Three-line from the ribbon updates the class to `doc-table table-style-three-line`.
- “Table properties” opens the properties dialog correctly.

## Boundaries

- This release only changes the entry point and layout; merged/split cells and column-width dragging are still not added. As in 0.4.1, GFM tables cannot reliably express merged cells or pixel widths.
- Table styles, width and horizontal placement continue to use the 0.4.1 Markdown comment format.
