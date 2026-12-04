# P8 Multi-File Open & Diff Compare · 0.4.5

Version: `0.4.5`  
Date: 2026-12-04

0.4.5 changes “Open another file” from replacing the current document to appending a tab, and extends Compare to any two open documents. Diff highlighting and scroll sync are optional, and split headers now keep only the document title and essential controls.

## Cleaner split headers

![Two-document compare with diff off](P8-差异关闭-0.4.5.png)

- Removed the left header descriptions “左侧 · 可编辑 / 左侧 · 当前文档”.
- Removed the right header descriptions “同一文件 · 左右均可编辑 · 独立滚动” and “阅读模式 · 只读预览”.
- Split headers now show only the document title, document picker, line/character counts, zoom and comparison toggles instead of long explanatory sentences.

## Multi-file open

- `File > Open` and the title-bar open button accept multiple Markdown / text files at once.
- Already-open documents stay open; newly selected files are appended to the tab bar in selection order, and the last file becomes active.
- Only a single untouched initial sample tab with no disk file is replaced by the first batch; in every other case files are appended.
- Reopening the same path does not create a duplicate tab; the existing tab is activated.
- If one file fails to read, the other files still open and each failure is reported; if every file fails, the current document is left unchanged.

## Compare any two documents

![Two-document diff compare](P8-差异对照-0.4.5.png)

- The left header now has a document picker so the left side can switch among all open tabs.
- The right header keeps “Follow active document” and fixed-document options, and can also select any open document.
- Both sides keep independent scroll positions; switching the left document does not close other tabs.
- Compare still supports vertical / horizontal layouts and a draggable divider.

## Optional diff highlighting

- The “差异” button in the right header and `View > Split > 差异` both toggle highlighting.
- When enabled, top-level HTML blocks are compared with LCS: unmatched blocks are marked red on the left (removed) and green on the right (added), with a count such as “4 处差异” or “无差异”.
- The diff view is a read-only side-by-side render, so comparison cannot accidentally modify a document. Turning diff off restores the editable Markdown source on the left while the right stays rendered.
- The diff preference is remembered; it defaults to off and is enabled when needed.
- Diffing is block-level (paragraphs, headings, lists, tables, etc.), not character-level. Very large documents fall back to marking whole pages when the comparison threshold is exceeded, keeping the UI responsive.

## Optional scroll sync

- The “同步” button in the right header and `View > Split > 同步` both toggle synchronized scrolling.
- Sync is on by default. When enabled, both sides scroll proportionally to their own scrollable height; when off, the panes are independent.
- Sync also works in diff view, where the left side uses the read-only render container’s scroll position.

## Verification notes

- With 3 tabs already open, selecting 2 files at once kept all 5 tabs and activated the last opened document.
- With two files selected for left/right, diff highlighting marked only the changed blocks and left identical paragraphs unchanged.
- Turning diff off restored the editable source on the left; turning it back on restored the read-only diff view.
- With sync on, scrolling the left pane moved the right pane proportionally; with sync off, scrolling the left pane left the right pane in place.
