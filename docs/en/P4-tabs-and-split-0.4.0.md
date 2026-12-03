# DocLite 0.4.0 Multi-file Tabs & Independent Split View

[中文](../P4-多文件页签与独立分屏-0.4.0.md) | **English**

Version: `0.4.0`  
Date: 2026-12-03

This release turns the single-document workspace into a multi-document one: WPS-style tabs in the title bar support creating, switching, closing and overflow management; rendered, source and reading views can split without entering compare mode, showing two positions in the same file with independent scrolling; and compare mode can pin any other tab as the right-hand document while keeping scroll sync.

## Multi-file tabs

![Multi-file tabs and the new-tab menu](../P4-多文件页签-0.4.0.png)

- The tab strip sits inline in the title bar next to Open, Save, Undo and Redo, and remains readable in dark and eye-care themes.
- Every tab shows a document icon, an ellipsized title, an unsaved dot and a close button. The active tab uses the paper colour, rounded top corners and a semibold title.
- Click a tab to switch; middle-click to close; focus a tab and press `Enter` / `Space` to activate or `Delete` to close.
- Each tab keeps its own ProseMirror state, so undo history and cursor position survive switching.
- The `+` button creates a blank Markdown tab. The adjacent chevron opens “New Markdown / Open file… / Close current tab”.
- When tabs exceed the visible width the strip scrolls horizontally and the active tab is scrolled into view; `+` and the chevron stay pinned.
- Opening a file that is already open activates the existing tab instead of creating a duplicate. Closing the last tab creates a fresh blank one.
- `Ctrl+Tab` / `Ctrl+Shift+Tab` cycle tabs, `Ctrl+N` creates a tab, and `Ctrl+W` closes the current tab.

## Non-compare split: one file, two positions

![The same file at different positions in the two panes](../P4-非对照分屏-0.4.0.png)

- Rendered, source and reading views can all split. Choose a vertical or horizontal split, drag the divider, double-click to restore 50%, or use the arrow keys for fine adjustment.
- The left pane is the active editor; the right pane is a read-only mirror. Both scroll independently and never call the sync routine, which makes it easy to compare different parts of one document.
- The rendered split mirrors the same rendered HTML, the source split uses a read-only textarea, and the reading split uses read-only page cards.
- Non-compare split keeps its own `splitRatio` (50% by default), so it does not inherit the last compare-mode ratio.
- Both pane headers stay pinned while scrolling and keep the file name and “Read-only mirror” state visible.
- Narrow panes switch the paper to fluid width with `clamp()` padding, so the fixed page margins cannot squeeze body text into many lines. Paginated narrow panes scroll horizontally.
- Sync is not offered in non-compare split; the Sync button is only active in compare mode.

## Multi-file compare and scroll sync

![Current source on the left, another document pinned on the right](../P4-多文件对照-0.4.0.png)

- Compare mode adds a document picker to the right pane: follow the current document by default, or pin any other tab.
- The left pane always shows the active tab’s Markdown source; the right pane renders the selected tab. Switching the active tab does not change a pinned right-hand document.
- If the pinned document is closed, the picker falls back to “Follow current document” instead of keeping a stale reference.
- The Sync button only applies to compare mode. It maps the source and rendered scroll positions proportionally; turning it off gives both panes independent scrolling.
- Compare remembers its own divider position. Double-click restores 46%, separate from the 50% used by ordinary split view.
- Unsaved tabs still provide their latest in-memory render to the right pane; no save is required first.

## Saving and closing

- Every tab tracks its own `dirty` state. If any tab is dirty, the status bar shows Unsaved and the window-close guard is armed.
- Closing a dirty tab asks for confirmation one tab at a time. After closing the active tab, the right neighbour is activated first, otherwise the left one.
- Closing the window offers “Save all and close / Don’t save / Cancel”. Save all activates dirty tabs one by one; cancelling any save aborts the close.
- Save, Save As, export and find/replace always operate on the active tab.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+N` | New blank Markdown tab |
| `Ctrl+O` | Open a file |
| `Ctrl+S` | Save the active tab |
| `Ctrl+Shift+S` | Save the active tab as |
| `Ctrl+W` | Close the active tab |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab |

## Build artifacts

| File | Size | SHA-256 |
| --- | --- | --- |
| `DocLite-Setup-0.4.0.exe` | 79.72 MB | `6AD04D00088A429499760ED39C42EE5C7662A772D82D34EEDC3131CC14428970` |
| `DocLite-Portable-0.4.0.exe` | 79.30 MB | `522D9DA542E3AB73AB9BEED3D523BBD117399D384AAA1035495AAA62F045DAEC` |
| `DocLite-Setup-0.4.0.exe.blockmap` | 83.9 KB | — |
| `app.asar` | 16.45 MB | — |

> Sizes use 1 MB = 1,000,000 bytes.

## Validation

- `npx tsc --noEmit` and `npm run build` pass.
- Electron + CDP interaction checks pass: create, switch, close a dirty tab, close the last tab and get a blank one, overflow with 11 tabs, and the `+` control staying visible.
- Rendered split at 50/50 scrolls independently: setting the left pane to `scrollTop=300` leaves the right at 0. The source split has two textareas and the right one is `readOnly`.
- Horizontal split gives two panes of about 50% height each. Reading split gives equal page widths and pinned pane headers.
- Multi-file compare shows the selected tab on the right. Source and rendered panes sync proportionally: left `600 / 6404` mapped to right `267 / 2860`.
- Tabs, the `+` control, split pane headers and the read-only mirror remain legible in the dark theme.

## Scope boundaries

- Tabs do not support drag reordering, renaming or session restore yet; the set of open tabs is not restored after restarting the app.
- Non-compare split always mirrors the same file and cannot switch the right pane to another file; use Compare view for cross-file comparison.
- Paginated narrow splits scroll horizontally rather than auto-scaling. In very narrow windows, drag the divider or collapse the ribbon.
