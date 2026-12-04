# P7 Dual-Pane Editing & Interaction Fixes · 0.4.4

Version: `0.4.4`  
Date: 2026-12-04

0.4.4 fixes four interactions: the language trigger now shows the opposite language, both panes of a same-file split are editable, scrollbars follow dark mode, and a strong rule marks page boundaries when the inter-page gap is hidden.

## Language trigger shows the opposite language

![Language trigger in Chinese UI](P7-语言反向-0.4.4.png)

![Language trigger in English UI](P7-语言反向-英文-0.4.4.png)

- In Chinese UI, or when Follow system resolves to Chinese, the trigger reads **Languange**.
- In English UI, the trigger reads **语言**.
- The menu still offers **中文 / English / Follow system**, keeps the active check mark and remembers the choice.
- The trigger always points at the other UI language: English for Chinese users, Chinese for English users.

## Both panes editable in a same-file split

![Dual editable panes](P7-双栏编辑-0.4.4.png)

- The right pane of a rendered split is now a second editable ProseMirror view instead of a read-only preview.
- Both views share one document, selection and undo history; typing, deleting, undo, redo and formatting commands propagate to the other pane immediately.
- Each pane keeps its own scroll position, so different sections of the same document can be edited side by side.
- The right source textarea is no longer read-only; edits on either side stay in sync, and the header reads “same file · both sides editable · independent scrolling”.
- Ribbon commands follow the last focused pane. Select text in the right pane and click Bold: both panes show the bold text and focus remains in the right editor.
- The status bar shows “Split · dual editable” in rendered and source splits.

## Dark-mode scrollbars

![Dark-mode scrollbars](P7-深色滚动条-0.4.4.png)

- Dark mode sets `color-scheme: dark` and `scrollbar-color` on `body`.
- WebKit scrollbars get a dark track, thumb, hover color and corner, covering the workspace, source editor, split panes, dialogs, menus and the table tools panel.
- The thumb stays a little lighter than the track so its position remains readable.

## Strong page boundary when the gap is hidden

![Page boundary with hidden gap](P7-分页粗线-0.4.4.png)

- With the inter-page gap hidden, a 3px rule is drawn through the center of the retained 8px breathing strip.
- The color follows the theme: `#7b8492` in light mode, `#a6afbc` in dark mode and the light value in eye-care mode.
- The rendered pagination overlay and reading / compare page cards share the same rule; both sides of a split show it.
- The rule is painted outside layout measurement, so text height does not change; double-clicking the strip still restores the gap.

## Verification

- `npm run build` passes; Vite reports 4824 modules.
- In Chinese UI the trigger reads `Languange`; after switching to English it reads `语言`.
- A rendered split contains two editable ProseMirror views. Typing in the right pane appears on the left, and typing on the left appears on the right.
- Both source textareas report `readOnly: false`; appending in the right pane keeps both values identical.
- Selecting text in the right pane and clicking Bold adds `strong` to both panes while focus stays in the right editor.
- Dark mode computes `color-scheme: dark` and `scrollbar-color: rgb(95, 106, 120) rgb(35, 39, 45)`.
- With the gap hidden, the boundary pseudo-element computes to `3px` in both rendered and reading page stacks.

## Boundaries

- Reading mode remains read-only, including its split right pane; dual editing applies to rendered and source modes.
- Compare mode still compares two different documents and is not converted into same-file dual editing.
- Dark scrollbars rely on Chromium `color-scheme` and WebKit scrollbar styling; verified on the current Electron 33 runtime.
