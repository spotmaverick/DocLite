# DocLite · Ribbon Redesign Final Notes

[中文](../功能区改版-定稿说明.md) | **English**

> English edition of the Chinese original.

Date: 2026-11-30
Scope: ribbon interaction and appearance of the P1 prototype. File I/O and Markdown fidelity were already finalized and are not covered here.

## 1. Style gallery

**Goal:** replace the heading dropdown with a Word-style gallery so switching a heading is visible and one click away.

- Location: `Home → Styles`.
- Shape: horizontal style cards in a single row; the group scrolls horizontally when it overflows.
- Cards: `Normal`, `Heading 1` … `Heading 6`.
- Visuals: `Normal` uses regular weight; heading cards are bold and decrease in size by level (H1 15px → H6 12px), giving a light preview without inflating body text.
- Selection: the card matching the current paragraph style gets a 2px gray outline; Normal and headings are mutually exclusive.
- Action: clicking a card applies that style to the current paragraph (or the top-level paragraphs covered by the selection); clicking the active card does not rewrite anything.
- Keyboard/mouse: pressing a card does not steal editor focus, so the target remains the current selection; unselected blocks and Markdown source are untouched.
- Differences from Word: no “default paragraph font” card, style modification, style sets or theme fonts; these cannot be expressed portably in Markdown.

## 2. Menu ownership

- `Home`: editing (undo/redo), font (bold/italic/strikethrough/inline code), paragraph (bullets/numbering/indent/alignment/quote), styles (heading gallery).
- `Insert`: link, image, table, code block, horizontal rule.
- `View`: display (light/dark/follow system/eye-care), zoom.
- **Code block moved from `Home → Styles` to `Insert`**; `Home` no longer shows a code-block button.
- Menu ownership only changes the entry point, not the Markdown output: fenced code blocks are still written with ```.

## 3. Ribbon size and display

### 3.1 Resizable groups

- Each ribbon group (Edit, Font, Paragraph, Styles, Insert, Display, Zoom) has a 6px drag hot zone on its right edge; hovering shows the accent color.
- Drag to change the group width in real time; minimum 64px. Mouse capture keeps the drag continuous outside the group.
- Group widths are stored locally and restored after restart; widths are keyed by group name and shared across tabs.
- When content exceeds the width, it is clipped/scrolled inside the group without squeezing neighbors; the whole ribbon can still scroll horizontally.

### 3.2 Show/hide the whole ribbon

- A collapse button sits at the far right of the tab bar: up arrow hides, down arrow expands.
- Double-clicking any ribbon tab (Home/Insert/View) also hides the ribbon.
- Clicking a tab while the ribbon is hidden expands it first, then switches tabs.
- Collapsed state is persisted; when hidden the panel is not rendered and the document moves up without a blank strip.

### 3.3 Paragraph group in one row

- The `Paragraph` group is a single row by default: bullets, numbering, decrease indent, increase indent, left/center/right/justify, quote — nine buttons.
- No two-row grid or line-break placeholders; narrow windows rely on ribbon horizontal scrolling instead of wrapping the group.

## 4. Views and themes

- Four appearances: `Light`, `Dark`, `Follow system`, `Eye-care`; the active item is highlighted.
- `Follow system`: reads `prefers-color-scheme`, listens for system changes and updates live.
- `Eye-care`: warm green paper, low-saturation green accent, avoiding pure white backgrounds and bright blue; links, selections and quote borders switch together.
- The title bar keeps a theme shortcut that cycles Light → Dark → Eye-care → Follow system, with an icon that matches the mode.
- Theme is stored locally; first launch defaults to Light.

## 5. Local preferences

| Key | Content | Default |
| --- | --- | --- |
| `doclite.theme` | `light` / `dark` / `system` / `eye` | `light` |
| `doclite.ribbonCollapsed` | `1` hidden / `0` shown | `0` |
| `doclite.groupWidths` | JSON: group name → pixel width | `{}` (automatic) |

## 6. Acceptance criteria

1. With the cursor in an H1, the `Heading 1` card is highlighted; clicking `Heading 2` turns the paragraph into H2, highlights `Heading 2`, and writes the `##` prefix.
2. `Home` has no code-block button; `Insert` shows link, image, table, code block and horizontal rule.
3. Dragging any group's right edge changes its width and the width persists; the minimum is 64px.
4. The collapse button hides/expands the ribbon; double-clicking a tab hides it; clicking a tab while hidden expands it.
5. At a 1280px window, the `Paragraph` group stays on one row with no second row.
6. When the system switches to dark, an app set to `Follow system` turns dark; switching back turns it light.
7. After choosing `Eye-care`, the paper is warm green and the accent is low-saturation green; it survives refresh.

## 7. Open items

- Whether to add a “restore default group widths” entry; currently each group must be dragged or local preferences cleared.
- Whether group widths should be stored per tab; currently they are shared by group name across tabs.
- Whether the style gallery needs left/right scroll arrows; currently it relies on the group scrollbar and trackpad horizontal swipe.
