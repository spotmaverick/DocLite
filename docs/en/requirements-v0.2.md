# DocLite · Lightweight Markdown Desktop Editor

## Requirements and Design (v0.2 Review Draft)

[中文](../需求与设计-v0.2.md) | **English**

> English edition of the Chinese original. All chapters are covered; long tables are condensed for readability. The Chinese v0.2 document is the authoritative record. The Electron implementation under `app/` supersedes the early WPF technical proposal in Chapter 5.

| Item | Content |
| --- | --- |
| Document version | v0.2 (review draft) |
| Date | 2026-11-30 |
| Status | Pending confirmation (Chapter 10, Q1–Q6) |
| Target platform | Windows 10 21H2+ / Windows 11, x64 |
| Working directory | `D:\PC_DATA\workspace\md_editor` |
| Requirement source | 2026-11-30 user instruction: ignore `需求草稿.txt`; benchmark Word; add bullets, numbering, headings, alignment, tables and other formatting |
| Version relationship | Replaces v0.1 and `需求草稿.txt`; this document wins on conflict |

> This draft covers requirements and design only, not a runnable program. After Chapter 10 is confirmed it becomes the v1.0 baseline and development starts.
>
> **2026-11-30 update:** Q1–Q4 confirmed (Q1=A alignment comment markers; Q2=Electron + ProseMirror; Q3=P1 includes all formatting capabilities; Q4=accept GFM table limits). Chapter 5 still contains the early WPF proposal as design background; the actual implementation is Electron under `app/`. The latest ribbon interaction is defined in `功能区改版-定稿说明.md`.
>
> **Key trade-off:** paragraph alignment is not a Markdown standard. This design stores it in invisible comment markers such as `<!-- align:center -->`, so the UI matches Word. Other Markdown tools lose alignment but keep the content intact. Requiring marker-free source would force a choice between “do not save alignment” and “wrap in HTML” (see Q1).

### Decision summary

1. **Form**: a portable single-file Windows app, originally .NET 8 + WPF; now Electron + React + ProseMirror. No installer required, no runtime dependency, offline by default.
2. **Reading**: render Markdown as CommonMark + GFM (tables, task lists, strikethrough) in a Word-like paper page; reading is the default state.
3. **Editing**: double-click to edit in place; selecting text shows a mini toolbar; the ribbon provides Word-style formatting entries.
4. **Formatting scope**: headings 1–6, bold/italic/strikethrough/inline code, bullets, numbering, multi-level indent, paragraph alignment, blockquotes, code blocks, links, images, tables (insert/rows/columns/column alignment/cell editing) and horizontal rules. Font size, font color and merged cells are not offered because Markdown cannot store them.
5. **Fidelity**: unedited content is emitted as the original byte slice; formatting rewrites only affected blocks; alignment uses compatible comment markers and degrades gracefully in other tools.
6. **Phases**: P1 core editing (rendering + formatting + tables); P2 source/side-by-side views; P3 advanced formatting; P4 output and enhancements.

## 0. Response to requirements

| # | Requirement | Design response | Section |
| --- | --- | --- | --- |
| 1 | Ignore `需求草稿.txt` | This document is the sole requirement basis; milestones are re-ordered | 7 |
| 2 | Benchmark Word | Simplified ribbon, paper page, style gallery, mini toolbar, status bar, Word shortcuts | 4 |
| 3 | Bullets | Paragraph group Bullets; multi-level indent; •/◦ rendering | 3.5.3 |
| 4 | Numbering | Paragraph group Numbering; continuous numbering; independent nested levels | 3.5.3 |
| 5 | Headings | Style gallery Normal / Heading 1–6; maps to `#`…`######`; outline levels | 3.5.2 |
| 6 | Alignment | Left/center/right/justify; comment markers; GFM column alignment uses colons | 3.5.4, 3.5.5 |
| 7 | Tables | Insert, cell editing, Tab navigation, row/column add/delete, column alignment, delete table; contextual Table Tools tab | 3.5.5 |
| 8 | Browse + edit | Rendered reading + in-place editing + formatting; source/side-by-side in P2 | 2.1, 2.2 |

## 1. Overview

### 1.1 Background

Markdown is common in engineering docs, READMEs and technical notes, but Windows lacks a desktop tool that feels like Word: comfortable rendered reading, in-place text editing, and familiar Word formatting for headings, lists, alignment and tables — without damaging the Markdown source.

### 1.2 Product goal

**A portable, fast-starting Windows desktop app whose interface and operations feel like Microsoft Word, offering rendered reading, in-place editing and Word-style formatting for .md files while keeping the source complete, portable and diff-friendly.**

### 1.3 Design principles

1. **Word first**: ribbon, paper page, style gallery, mini toolbar, status bar and shortcuts follow Word muscle memory.
2. **Rendering is what you see**: the default is the typeset result, not the source; source is the storage format behind the scenes.
3. **Source fidelity**: unedited bytes stay unchanged; formatting rewrites only affected blocks; a failed save never damages the original.
4. **Only durable formatting**: native Markdown maps directly; the few unsupported abilities (paragraph alignment) use compatible markers and degrade gracefully; font size, color and merged cells are not offered to avoid “set it and lose it”.
5. **Restraint and lightness**: single file, no install, no account, no cloud, offline by default, no telemetry.

### 1.4 Non-goals

- Not a full Word replacement (no .docx, no publication-grade layout).
- Not a Markdown tutorial or validator (a Format command may come later).
- No cloud sync, collaboration or mobile; cross-platform is only a technical reserve.
- No formatting Markdown cannot express: font, size, color, highlight, underline, paragraph borders/shading, page margins, columns, headers/footers, merged cells, column widths, cell background.

### 1.5 Users and scenarios

| User | Scenario |
| --- | --- |
| Technical writer / engineer | Read and edit READMEs, design docs and API notes; add headings, lists and tables |
| Office user | Receives a .md file and wants to edit, format and add tables like Word, then send it back |
| Documentation maintainer | Fix typos in a git repository and keep the diff limited to changed lines |

## 2. Core interaction model

### 2.1 Three display modes

| Mode | Description | Phase |
| --- | --- | --- |
| Rendered | Typeset display; double-click to edit in place; main formatting surface | P1 |
| Source | Plain-text Markdown editing with monospace font and syntax highlighting | P2 |
| Side-by-side | Source left, rendered right; synchronized scrolling and block-level anchoring | P2 |

P1 shows the three-way switcher with Source/Side-by-side disabled and a “coming in a later version” hint.

### 2.2 Five interaction states

| State | Enter | Capabilities | Visual feedback |
| --- | --- | --- | --- |
| Reading | Default / exit editing | Scroll, select, copy, Ctrl+Click links | Normal layout, no cursor |
| In-place text | Double-click a text block | Insert/delete characters, split/merge paragraphs, no formatting change | Light blue block background + blue left bar + cursor + hint |
| Format selection | Drag-select text | Mini toolbar and ribbon format buttons enabled | Selection highlight + floating mini toolbar |
| Table editing | Cursor enters a table | Cell text, row/column add/delete, column alignment | Light blue table border + contextual Table Tools tab |
| Source editing | Right-click “Edit source” | Edit the current block's Markdown source with syntax active | Floating source panel anchored to the block |

“Block” means a rendered unit: heading, paragraph, list, quote, code block, table, image, horizontal rule, etc.

### 2.3 Editing capabilities and boundaries

| Allowed | Not offered (Markdown cannot persist) |
| --- | --- |
| Insert, delete, replace, copy/paste plain text | Font, size, color, highlight, underline (HTML-based, not yet) |
| Enter splits paragraphs, Backspace merges same-type blocks, Shift+Enter soft break | Paragraph borders, shading, page margins, columns, headers/footers |
| Bold / italic / strikethrough / inline code on selection | Merged cells, column widths, cell background |
| Heading 1–6 / Normal, bullets, numbering, quote, code block | Custom bullet glyphs, letter/Roman numbering |
| Multi-level list indent, add/remove items, auto-renumber | Inline formatting across blocks (only block-level across blocks) |
| Paragraph alignment (left/center/right/justify) | Page-level alignment, text direction |
| Table insert, cell edit, row/column add/delete, column alignment, delete table | Headerless tables, multiple paragraphs in a cell |
| Undo/redo, find | Drag-and-drop text movement (revisit in P3) |

### 2.4 Input is literal

All characters typed in rendered view are treated literally and do not trigger Markdown syntax; they are escaped according to context on save. Formatting can only be applied explicitly through the ribbon, mini toolbar or context menu.

| You type in rendered document | Shown while editing | Stored in source |
| --- | --- | --- |
| `*` | * | `\*` |
| `**注意**` | \*\*注意\*\* (literal) | `\*\*注意\*\*` |
| `[1](a)` as plain text | [1](a) (literal) | `\[1\]\(a\)` |
| `a\|b` in a table cell | a\|b | `a\|b` |
| `**x**` in a code block | \*\*x\*\* | as-is (no escaping in code) |
| `- 列表` at line start | - 列表 (literal) | `\- 列表` |
| Backslash `\` | \ | `\\` |

### 2.5 Format inheritance and cleanup

- Newly typed characters **inherit the display style of the character to the left**: inside bold text they stay bold; inside a link they stay in the link.
- Deleting all text of an inline style automatically removes its markers, avoiding leftover `****`.
- Turning a format off removes the original markers first instead of nesting more.

### 2.6 Structural editing rules

| Operation | Behavior |
| --- | --- |
| Enter (body paragraph) | Split into two body paragraphs at the cursor |
| Enter (heading) | Create a body paragraph after the heading (Word behavior) |
| Enter (list item) | New sibling item with the same marker; numbering continues |
| Enter (empty list item) | Exit the list to a body paragraph |
| Enter (inside quote) | New quote paragraph at the same level |
| Enter (inside code block) | Insert a line break; code content is literal |
| Shift+Enter | Soft line break within the paragraph; source writes `\` at line end |
| Backspace (block start) | Merge only same-type adjacent blocks (body+body, quote+quote); other types show a hint |
| Tab / Shift+Tab (list) | Increase / decrease one indent level (2 spaces each) |
| Tab / Shift+Tab (table) | Next / previous cell |

## 3. Functional requirements

### 3.1 Files and documents

| ID | Requirement | Phase | Acceptance |
| --- | --- | --- | --- |
| F01 | Open: dialog, drag-drop, recent list, command-line argument, file association | P1 | Multi-encoding md opens |
| F02 | Save: Ctrl+S; atomic write (temp file + replace) | P1 | Interrupted save does not damage the original |
| F03 | Save As with encoding (UTF-8 / UTF-8 BOM / GB18030) | P1 | Encoding and line endings correct |
| F04 | 10 recent files, invalid entries auto-cleaned | P1 | Survives restart |
| F05 | Encoding detection: BOM → UTF-8/UTF-16; no BOM → strict UTF-8, fallback GB18030 | P1 | Shown in status bar; reopen with another encoding |
| F06 | Preserve line endings (CRLF / LF / CR) | P1 | Unchanged after save |
| F07 | External modification detection: reload / keep | P1 | No silent overwrite |
| F08 | Close confirmation: save / don't save / cancel | P1 | No data loss |
| F09 | New blank document | P1 | — |
| F10 | Crash-recovery snapshot (default 60s) | P1 | Recover after abnormal exit |
| F11 | Single-instance focus for the same file | P1 | Avoid double-open overwrite |
| F12 | Open read-only file with hint, Save As only | P1 | Original not written |

### 3.2 Views and appearance

| ID | Requirement | Phase |
| --- | --- | --- |
| V01 | Three display modes (P1 rendered only) | P1/P2 |
| V02 | Paper view (default) / full-width view | P1 |
| V03 | Zoom 50%–200% | P1 |
| V04 | Theme: light / dark / follow system | P1 |
| V05 | Reading settings: body font, three sizes, three line spacings, first-line indent | P1 |
| V06 | Find (Ctrl+F) | P1 |
| V07 | Full screen / focus mode | P2 |
| V08 | Outline navigation pane | P2 |

### 3.3 Rendering specification

Baseline: **CommonMark 0.30 + GFM** (tables, task lists, strikethrough, autolinks) + footnotes + YAML front matter + alignment marker extension.

| Markdown element | Rendering (Word look) | P1 |
| --- | --- | --- |
| Heading 1–6 | Bold headings by level, mapped to Word outline levels 1–6 | ✅ |
| Paragraph | Body style, 8pt after, 1.65 line height, optional first-line indent | ✅ |
| Bold / italic / bold italic | Weight and slant | ✅ |
| Strikethrough | Single line-through | ✅ |
| Inline code | Monospace, light gray background, small radius | ✅ |
| Code block | Monospace, light gray background, radius, language label, basic syntax coloring, horizontal scroll | ✅ |
| Quote (nestable) | Left bar + light background, indented by level | ✅ |
| Unordered list | • / ◦ by level, multi-level | ✅ |
| Ordered list | 1. 2. 3.; independent numbering per level | ✅ |
| Paragraph alignment | Left/center/right/justify from alignment marker | ✅ |
| Table | Three-line look, light header with bold text, column alignment, editable cells | ✅ |
| Link | Blue underline; Ctrl+Click opens; relative `.md` opens in app | ✅ |
| Image | Centered, scaled to content width; placeholder + alt on failure | ✅ |
| Horizontal rule | Thin separator | ✅ |
| Footnote | Superscript in body + footnote area at end | ✅ |
| YAML front matter | Collapsible “Document properties” card at top | ✅ |
| Raw HTML | Not executed, not styled; block-level shown as gray monospace | ✅ |
| Task list | Read-only checkbox in P1; writable in P3 | Partial |
| Math / Mermaid | Shown as source / code block | Degraded |

Security: no script engine; HTML not executed; images decoded as bitmaps only; link protocols allow only http / https / mailto and in-app relative md paths.

### 3.4 In-place text editing

1. **Enter**: double-click editable text → select the word/character at the click, light blue block highlight, blue left bar, visible cursor, status “Editing · text only”.
2. **Editable objects**: paragraphs, heading text, list item text, quote paragraph text, table cells, code block content.
3. **Boundary**: the cursor stays inside the current block; Shift selection stops at block boundaries.
4. **Keyboard**: characters, Backspace/Delete, arrows, Home/End, Ctrl+A (block), Ctrl+C/X/V, Ctrl+Z/Y; Enter and Tab follow 2.6.
5. **Paste**: plain text; multi-line content outside code blocks joins into one line with a hint; code blocks keep line breaks; syntax characters are escaped.
6. **Exit/commit**: click outside, Ctrl+S, switch view or window blur commits; Esc commits and exits.
7. **Undo**: block-level text snapshots; consecutive input within 500ms merges into one step; undo after save re-marks dirty.
8. **IME**: no commit or disk write during composition; compatible with Microsoft Pinyin and Sogou.
9. **After commit**: re-parse the block, refresh the mapping, redraw only that block.

### 3.5 Word-style formatting (core of this phase)

#### 3.5.1 Capability matrix

| Capability | Word-style entry | Markdown storage | Key limit | Phase |
| --- | --- | --- | --- | --- |
| Heading 1–6 / Normal | Home · Style gallery | `#`…`######` / remove prefix | Top-level paragraphs only; not in tables or list items | P1 |
| Bold / italic / strikethrough | Home · Font B/I/S | `**` / `*` / `~~` | Selection within one block | P1 |
| Inline code | Home · Font `<>` | Backticks, lengthened on conflict | Same | P1 |
| Bullets | Home · Paragraph | `- ` | Glyph chosen by renderer, not customizable | P1 |
| Numbering | Home · Paragraph | `1. ` | Numeric only; auto-renumber | P1 |
| Multi-level indent | Paragraph / Tab | 2 spaces per level | Lists only | P1 |
| Paragraph alignment | Home · four alignment buttons | `<!-- align:… -->` | Other tools lose alignment only | P1 |
| Quote | Home · Styles | `> ` | Nestable | P1 |
| Code block | Home · Styles | Fenced ``` | Content not escaped | P1 |
| Link | Insert · Link / Ctrl+K | `[text](URL)` | Protocol allowlist | P1 |
| Image | Insert · Image | `![alt](path)` | Bitmap; SVG not yet | P1 |
| Table | Insert · Table; Table Tools | GFM table | Header required; no merge/column width | P1 |
| Horizontal rule | Insert · Horizontal rule | `---` | — | P1 |
| Task list | Home · Paragraph | `- [ ]` | Write-back in P3 | P3 |
| Footnote | Insert · Footnote | `[^1]` | — | P3 |
| Font / size / color / highlight / underline | — | Markdown unsupported | Not offered (disabled with explanation) | — |
| Merged cells / column width / cell background | — | GFM unsupported | Not offered | — |

#### 3.5.2 Headings

- Style gallery: Normal, Heading 1, Heading 2, Heading 3 (dropdown to 6), Quote, Code block; each with a live preview in the current theme.
- Apply: rewrite the block prefix to `#` × n + space; switching back to Normal removes it; text and inline formatting inside are preserved.
- Setext headings (`===` / `---`) keep their form when the level is unchanged; changing level converts to ATX `#`.
- Limit: headings apply only to top-level paragraphs; list items, table cells and quotes do not offer heading styles to avoid ambiguous structures.

#### 3.5.3 Bullets and numbering

- Bullets: convert selected body paragraphs to `- ` list items; click again to return to body. Each selected paragraph becomes one item.
- Numbering: convert to `1. ` ordered list; adding/removing items **auto-renumbers**; “start numbering” changes only the first item (the renderer continues).
- Multi-level: Tab increases one level, Shift+Tab decreases; 2 spaces per level; nested lists number independently.
- Enter: new sibling item inside a list; Enter on an empty item exits the list (Word habit).
- Limits: no custom glyphs (•/◦/▪ determined by theme and level), no letter/Roman numbering (not stored by Markdown); task lists in P3.

#### 3.5.4 Paragraph alignment (Markdown extension)

- Four buttons: left (default), center, right, justify; shortcuts `Ctrl+L / E / R / J`.
- Storage: an invisible comment line immediately before the block, e.g. `<!-- align:center -->`; left alignment writes nothing.
- Targets: paragraphs, headings, quote paragraphs, image paragraphs; multi-block selections write per block.
- Rendering: read the marker and set paragraph alignment; the marker itself is hidden. It is visible in source view (P2).
- Compatibility: other Markdown tools ignore comments; content displays normally, only alignment is lost; syntax is not broken.
- Limits: list items and table cells do not offer paragraph alignment (tables use column alignment; lists keep bullet positions).

#### 3.5.5 Tables (Word-style)

- **Insert**: ribbon Insert · Table or context menu; default 3×3 with header; inserted after the current block; cursor enters the first cell.
- **Cell editing**: type directly; Tab/Shift+Tab move between cells; Enter commits and moves to the next row in the same column (GFM cells do not support multiple paragraphs).
- **Rows/columns**: insert row above/below, column left/right, delete current row/column, delete table.
- **Column alignment**: left/center/right by rewriting the separator row `:---` / `:---:` / `---:`; header follows.
- **Inline formatting in cells**: bold, italic, strikethrough, inline code, links (GFM cells allow inline syntax).
- **Contextual tab**: when the cursor is in a table, a Table Tools tab appears with the commands above.
- **Limits**: GFM tables require a header; no merged cells, column-width dragging, cell background, multi-paragraph cells or headerless tables. These buttons are not shown; Help explains why.
- **Delete**: deleting the last row or column that would make the table invalid prompts “Delete the whole table”.

#### 3.5.6 Inline formatting, quotes and code blocks

- Inline formatting applies to the selection; clicking again toggles off. If the selection crosses blocks, inline buttons are disabled with “Select within one paragraph”.
- With no selection, inline format buttons are disabled (no “pending format” state, avoiding empty markers).
- Quote: toggle `> ` for the whole block; multi-block selections add/remove per block; quotes can nest (click again adds a level).
- Code block: convert the whole block to a fenced code block with optional language; content is not escaped or parsed; exiting restores a body paragraph.
- Clear formatting: remove inline markers from the selection (P3).

#### 3.5.7 General formatting rules

1. Format commands rewrite **only affected blocks**; other blocks stay byte-identical.
2. New markers use canonical forms (`**`, `*`, `-`, `1.`, `#`); turning off a format removes the original marker first.
3. All formatting operations enter the undo stack and can be reverted as a unit.
4. After structural changes (split, merge, list add/remove, table rows/columns), the cursor and selection restore by character offset; on failure, go to the block start.
5. Unsupported Word features do not appear in the ribbon; if present in a context menu, they are disabled with a one-line reason.

### 3.6 Context menu (Word-style)

| Context | Items |
| --- | --- |
| Text selection | Cut, copy, paste, bold, italic, strikethrough, inline code, heading level, bullets, numbering, alignment, link, clear formatting (P3) |
| Paragraph | Bullets, numbering, alignment, quote, code block, edit source |
| Table | Insert row above/below, insert column left/right, delete row, delete column, column alignment, delete table |
| Link | Open link, copy link address |
| Image | Copy image, open in File Explorer (P2) |

“Edit source” remains an auxiliary entry: a floating panel anchored to the current block where the Markdown source can be edited with syntax active.

### 3.7 Find (P1)

Ctrl+F opens a find bar at the top right; typing highlights all matches, Enter next, Shift+Enter previous, Esc close; case-sensitive option; shows “n of m”. Replace is P3.

### 3.8 Status bar

Message area | edit state | word count (Word convention) | character count | encoding | line ending | current mode | zoom slider.

### 3.9 Settings (P1)

- General: theme, language (Chinese in phase 1), recent-file count, remote images, `.md` file association button.
- Reading: body font / size / line spacing / first-line indent, code font, paper or full width.
- Editing: snapshot interval, undo merge duration, paste hints, default table rows/columns (3×3).
- About: version, third-party licenses, log directory, shortcut list.
- Storage: `%APPDATA%\DocLite\settings.json`.

### 3.10 Shortcuts

| Shortcut | Function | Phase |
| --- | --- | --- |
| Ctrl+O / Ctrl+S / Ctrl+Shift+S | Open / save / save as | P1 |
| Ctrl+N / Ctrl+W | New / close window | P1 |
| Ctrl+F / F3 / Shift+F3 | Find / next / previous | P1 |
| Ctrl+Z / Ctrl+Y | Undo / redo | P1 |
| Ctrl+B / Ctrl+I | Bold / italic | P1 |
| Ctrl+Alt+1–6 | Heading 1–6 | P1 |
| Ctrl+Shift+N | Normal style | P1 |
| Ctrl+L / E / R / J | Left / center / right / justify | P1 |
| Ctrl+K | Insert link | P1 |
| Tab / Shift+Tab | List indent / table cell navigation | P1 |
| Ctrl+plus / minus / 0 | Zoom in / out / 100% | P1 |
| F11 | Full screen | P2 |

## 4. UI design

### 4.1 Layout

```
┌ Title: [icon] Quick access ······ Product requirements.md ······ — □ × ┐
├ Ribbon: File │ Home │ Insert │ View │ Help                                  ┤
│ Clipboard │ Font B I S <> │ Paragraph ≡ 1. ⇥ align ▤ │ Styles Normal/H1/H2  │
├──────────────────────────────────────────────────────────────────────────┤
│  Light gray workspace                                                    │
│         ┌──────────── A4 paper ────────────┐                             │
│         │  Heading (large bold)             │                             │
│         │  Body paragraph, **bold**, *italic*│                            │
│         │  • list   1. number   ▦ table     │                             │
│         └───────────────────────────────────┘                            │
├ Status: message │ edit state │ words │ encoding │ line ending │ mode │ 100% ┤
└──────────────────────────────────────────────────────────────────────────┘
```

- Standard system window frame + in-app title row; no immersive custom chrome; Windows 11 Mica is P4.
- P1 does not do true pagination: the paper is one continuous long page (visually close to Word Page View); print/PDF pagination is P4.

### 4.2 Ribbon and command matrix

Word 2019+ **simplified ribbon** (single-row height), custom-drawn, no third-party Ribbon library.

| Tab | Group | P1 content | P3 additions |
| --- | --- | --- | --- |
| File | Backstage full-screen page | Open, new, save, save as, recent, settings, about, exit | — |
| Home | Clipboard | Cut, copy, paste | — |
| Home | Font | Bold, italic, strikethrough, inline code | Clear formatting |
| Home | Paragraph | Bullets, numbering, increase/decrease indent, left/center/right/justify, quote | Task list, line spacing (view level) |
| Home | Styles | Normal, Heading 1–6, code block (live preview) | — |
| Home | Edit | Find | Replace |
| Insert | Insert | Link, image, table, horizontal rule | Footnote, task list |
| View | Display and reading | Three display modes (rendered only), zoom, theme, reading settings | Full screen, outline |
| Table Tools | Contextual tab when cursor is in a table | Insert row/column, delete row/column, column alignment, delete table | — |
| Help | Help | Shortcuts, about, log directory | — |

### 4.3 Typography (light theme)

| Element | Font / size | Color and decoration | Spacing |
| --- | --- | --- | --- |
| Body | Microsoft YaHei 11pt | #1F2328 | 1.65 line height, 8pt after, no first-line indent |
| H1 | 22pt Semibold | #12324F | 20pt above / 10pt below |
| H2 | 17pt Semibold | #12324F | 16pt above / 8pt below |
| H3 | 14pt Bold | #1F3A55 | 12pt above / 6pt below |
| H4–H6 | 12.5 / 11.5 / 11pt Bold | #1F3A55 | 10pt above / 4pt below |
| Inline code | Consolas 10pt | #F2F4F7 background, 3px radius, 2×4 padding | — |
| Code block | Consolas 10pt | #F7F8FA background, #E3E6EA border, 6px radius, 12px padding | 10pt after |
| Quote | Body | 3px left bar #2B579A, #FAFBFC background, #4A4F55 text | 8×12 padding |
| Table | 11pt | Header #F1F4F9 bold, #D8DEE6 border, 6×10 cell padding | 10pt after |
| Link | Body | #1A5FB4 + underline | — |
| Paper | A4 210mm wide, 25.4mm margins | White paper, soft shadow; workspace #EEF1F5 | — |

Dark theme uses an isomorphic palette (paper #23272E, text #E6E8EB, code #1B1E23) and does not invert images.

### 4.4 Mini toolbar and editing visuals

- After selecting text, a two-row mini toolbar appears above the selection (Word-style): row 1 B / I / S / `<>` / link; row 2 heading level, bullets, numbering, alignment.
- Active block: light blue `#E8F0FE` background, 2px `#2B579A` left bar, 3px radius.
- Editing hint: 12px hint above the block “Editing · text only, formatting unchanged”, fades after 3 seconds.
- Table: light blue border while editing; Table Tools tab appears/disappears with the cursor.
- Save state: a dot after the filename means unsaved.

### 4.5 Empty state and dialogs

- Empty state: centered “Open Markdown file” button, secondary “New document”, recent files below; drag-drop supported.
- Dialogs: encoding choice, external modification conflict, file locked, file too large, invalid table, image load failure (status bar toast).
- Errors: Chinese, actionable (retry / save as / copy path).

### 4.6 Mockups

AI-generated layout mockups (visual direction only; text details follow this document):

- `docs/界面示意-浏览态.png`
- `docs/界面示意-编辑态.png`
- `docs/界面示意-格式编辑.png`
- `docs/界面示意-表格编辑.png`
- `docs/界面示意-对照模式.png` (P2 preview)

## 5. Technical proposal

### 5.1 Technology selection (early study)

| Dimension | WPF + .NET 8 (recommended then) | Tauri 2 + WebView2 | WinUI 3 | Electron |
| --- | --- | --- | --- | --- |
| Install size | ~45–75MB single file, self-contained | 3–8MB, needs system WebView2 | ~40–80MB + Windows App Runtime | 90–150MB |
| Memory (100KB doc) | ~120–220MB | ~150–300MB | ~120–200MB | 300MB+ |
| Word feel / rich text | Native rich text with built-in bold/italic/list/align/table commands | Custom drawing, WebView font/IME limits | Weak RichEditBox | Custom drawing |
| Markdown round-trip fidelity | Markdig AST + source slices; block rewrites | ProseMirror serialization, complex escaping | Average | Strong |
| Cold start | ~0.5–1.5s | ~0.3–0.8s | ~0.8–1.5s | 1–2s |
| Complexity / ecosystem | Medium, mature; list/table editing custom | Medium-high, two stacks; mature table/list editing | High, packaging pitfalls | Low-medium |
| Conclusion | **Adopted then** | Size-first fallback (Q2) | Not adopted | Not adopted |

The original conclusion was **C# + .NET 8 + WPF + Markdig**. The confirmed Q2 decision later switched to **Electron + React + ProseMirror**, which is the actual implementation under `app/`.

### 5.2 Architecture (original WPF proposal)

```
Presentation (WPF): MainWindow · RibbonBar · DocumentSurface · StatusBar
                    MiniToolbar · Table Tools tab · source overlay · dialogs
Application:        DocumentController · ViewModeManager · CommandBus
                    FormatCommandService · RecentFiles
Domain:             MdDocument / Block (RawSource · Ast · VisibleMap · Alignment · IsDirty)
                    EditSession · SourceMap · EscapeService · Serializer
                    ListService · TableService · AlignmentService · UndoStack · SearchService
Infrastructure:     FileService (encoding/line endings/atomic write) · MarkdigAdapter
                    FlowDocumentBuilder · ThemeStyles · CodeHighlighter · ImageLoader · Logger
```

| Module | Responsibility |
| --- | --- |
| DocumentSurface | Paper container, RichTextBox host, hit testing, selection and editing state |
| MdDocument / Block | Document and block model: source slice, AST, visible map, alignment, dirty flag |
| SourceMap | Character-level mapping between visible ranges and source ranges |
| FormatCommandService | Entry points and toggle logic for bold/italic/heading/list/alignment/quote/code |
| ListService | List conversion, indent, Enter new item, delete item, renumber |
| TableService | GFM table insert, row/column add/delete, column alignment, delete |
| AlignmentService | Write/remove/parse alignment markers |
| Serializer | Block source concatenation, format block rewrite, table rebuild, fidelity checks |

### 5.3 Document model and source fidelity (key design)

```
MdDocument
├ FilePath / Encoding / HasBom / LineEndings / TrailingNewline
├ Blocks: Block[]
└ IsDirty

Block
├ Kind            // paragraph/heading/list/quote/code/table/image/rule/front matter/HTML
├ RawSource       // exact source slice (mutable)
├ TrailingRaw     // blank lines and line break after the block, preserved
├ Ast             // parse result within the block
├ VisibleMap      // visible character ↔ RawSource offset
├ Alignment       // Left/Center/Right/Justify from marker
└ IsDirty
```

**Open flow**: bytes → detect encoding/BOM → source (no newline normalization) → parse with source spans → slice into blocks (including separators and alignment markers) → build visible map → render.

**Two kinds of edits, two paths**

1. **Text-only edit** (in-place): locate the source offset via `VisibleMap`, insert escaped characters; deletion removes the range and cleans empty inline containers. Only the block's `RawSource` changes.
2. **Format/structure edit** (format command): rewrite the affected block semantically:
   - inline format: insert/remove `**`, `*`, `~~`, backticks;
   - heading: change prefix;
   - list: change marker, indent, renumber;
   - quote: add/remove `> `;
   - code block: convert fences;
   - alignment: add/remove comment marker;
   - table: rebuild the whole GFM table from the table model;
   - structure: split/merge lists and paragraphs, add/remove table rows/columns.

**Save flow**: concatenate `Block.RawSource + TrailingRaw` in order; unedited blocks are emitted verbatim; preserve BOM, encoding, line endings and trailing newline; write a temp file then atomically replace.

**Four fidelity invariants**

1. Unedited blocks are byte-identical to the file at open time.
2. Edited blocks produce valid Markdown that renders the same after reopening.
3. Format operations change only affected blocks; untouched blocks stay byte-identical.
4. Any save failure leaves the original file intact.

**Why not re-serialize the whole document**: it rewrites marker style, spacing and blank lines, breaking git diffs and author intent. Source slices + local rewrites are the key to fidelity.

**Marker normalization**: new markers use `**` / `*` / `-` / `1.` / `#`; existing blocks keep their style (`_` emphasis, `*` bullets, `1)` numbering); turning off a format removes the original marker first. Table rebuilds keep column alignment and cell text.

**Alignment marker syntax**: a line before the block `<!-- align:left|center|right|justify -->`, adjacent to the content; left alignment writes nothing. Parsing assigns it to the Block; rendering hides it. User-typed `<` is escaped and cannot fake a marker.

### 5.4 Render pipeline

1. Markdig configuration: CommonMark + Table, TaskList, Strikethrough, AutoLink, Footnote, YamlFrontMatter; HTML nodes kept but custom-rendered; alignment markers extracted in block preprocessing.
2. AST walk: block → Paragraph / List / Table / Section; inline → Run / Bold / Italic / Hyperlink / InlineUIContainer; image → BlockUIContainer; code block → shaded paragraph + colored runs.
3. Paragraph alignment from `Block.Alignment`.
4. Table: FlowDocument Table with header style, column alignment and borders; inline formatting kept.
5. Lists: FlowDocument List with per-level bullet/number and indent.
6. Themes, special elements, code coloring and large-document strategy follow v0.1 (HTML gray blocks, front matter card, footnote area, async images).
7. Rendering never modifies the source.

### 5.5 Edit and format pipeline

1. Hit test: `RichTextBox.GetPositionFromPoint` → block tag → editable?
2. Enter: `IsReadOnly=false`, lock the current block as the only text target, place cursor/selection.
3. Command filter: characters/backspace/delete/navigation pass; structural keys follow 2.6; format shortcuts go to `FormatCommandService`.
4. Selection format: visible range → source range → insert/remove markers → re-parse and redraw the block → restore selection.
5. Block format: heading/list/alignment/quote/code as block transactions; multi-block selections per block.
6. Table: `TableService` maintains the table model; each operation rebuilds that table's source and redraws; cursor goes to the target cell.
7. Undo: text edits use block snapshots; format operations push a snapshot of affected blocks; structural operations record block order and source.
8. IME: no commit or escaping during composition.
9. Commit/exit rules follow 3.4.

### 5.6 Escaping and marker rules

| Context | Characters to escape | Example |
| --- | --- | --- |
| Body / heading text | `\` `` ` `` `*` `_` `[` `]` `<` `>` `~` `\|` | `a*b` → `a\*b` |
| Line start | `#` `>` `-` `+`, digit followed by `.` or `)` | `- x` → `\- x`; `1. x` → `1\. x` |
| Table cell | `\|` | `a\|b` |
| Link text | `[` `]` `\` | `\[说明\]` |
| Inline code | No escaping; lengthen backticks on conflict | Content with ``` → four backticks |
| Code block | No escaping; lengthen fence on conflict | — |
| Alignment marker | User-typed `<` always escaped | `<!-- align -->` → literal text |

Only characters that could be parsed as syntax are escaped; ordinary punctuation is not backslashed, keeping source readable.

### 5.7 Performance and large files

| Size | Strategy |
| --- | --- |
| ≤2MB | Full render, visible area first |
| 2–5MB | Progressive block rendering (200 blocks per batch), load on scroll |
| >5MB | Prompt before opening, optional continue |
| >20MB | Recommend another tool (force open with warning) |
| Edit/format | Redraw only affected blocks; table operations rebuild only that table; parse cache |

### 5.8 Packaging and release

- Publish: `dotnet publish -c Release -r win-x64 --self-contained` + `PublishSingleFile` + compression; target 45–75MB.
- Portable: copy the exe and run; first run extracts to a temp directory.
- Settings: `%APPDATA%\DocLite`; logs and recovery snapshots: `%LOCALAPPDATA%\DocLite`.
- File association: “Set as default .md handler” writes HKCU and can be undone.
- Optional code signing to reduce SmartScreen warnings.

### 5.9 Project structure (original)

```
md_editor/
├ docs/
├ src/DocLite.App/          # WPF windows, ribbon, mini toolbar, paper view, dialogs
├ src/DocLite.Core/         # document model, parsing, source map, escaping, serialization, search
├ src/DocLite.Render/       # AST→FlowDocument, theme styles, code coloring, image loading
└ tests/DocLite.Core.Tests/ # fidelity, escaping, formatting, table round-trip + samples
```

## 6. Non-functional requirements

| ID | Metric | Target |
| --- | --- | --- |
| NFR-01 | Cold start (SSD) | ≤1.5s |
| NFR-02 | First screen of a 1MB document | ≤1s |
| NFR-03 | Input-to-display latency | ≤50ms (P95) |
| NFR-04 | Memory (100KB document) | ≤220MB |
| NFR-05 | Single-file size | ≤80MB compressed |
| NFR-06 | Format command response | ≤100ms (P95, including redraw) |
| NFR-07 | Stability | No content loss on crash (snapshot + atomic write); no unhandled exception dialogs |
| NFR-08 | Compatibility | Win10 21H2+ / Win11, x64; runs without admin |
| NFR-09 | High DPI | 100%–300% without misalignment (Per-Monitor V2) |
| NFR-10 | Security | No HTML execution, no scripts, protocol allowlist, no telemetry, offline by default |
| NFR-11 | Accessibility | Full keyboard access, high-contrast readable, basic screen-reader support |
| NFR-12 | Localization | Simplified Chinese in phase 1, resource-based |
| NFR-13 | Logging | Local rolling logs without document content |

## 7. Phases

| Phase | Theme | Scope | Exit criteria | Estimate |
| --- | --- | --- | --- | --- |
| P0 | Design finalization | Review this document, confirm Q1–Q6 | Becomes v1.0 | This round |
| P1 | Core editing | File operations, main rendering, paper view, in-place editing, structural editing, inline formatting, headings, bullets/numbering, multi-level indent, paragraph alignment, quotes, code blocks, links/images, tables (insert/rows/columns/alignment), undo, find, theme/zoom, single-file packaging | All Chapter 8 acceptance items pass | 18–22 person-days |
| P2 | Three views and efficiency | Source mode (syntax highlighting), side-by-side (sync scroll/block anchor), outline, full-screen focus | Three modes and side-by-side scrolling correct | 5–7 person-days |
| P3 | Advanced formatting | Task list checkboxes, footnotes, advanced tables (HTML table/column width feasibility), complex nested lists, format painter, clear formatting, drag text, print preview | P3 capabilities usable and round-trip correct | 8–10 person-days |
| P4 | Output and enhancements | Print/PDF, HTML export, KaTeX formulas / Mermaid (WebView2), SVG, spell check, multilingual, optional updates | Print pagination and formula rendering correct | 8–10 person-days |

Estimates assume one developer including self-testing; P1 includes all specified formatting capabilities per the new requirement.

## 8. P1 acceptance criteria

1. On a clean Windows 11, double-click the exe to start with no install or runtime dependency; cold start ≤1.5s.
2. Open 20 sample md files; rendering matches 3.3 with no syntax markers leaking.
3. Open and save immediately: byte-identical (including BOM, CRLF and trailing newline).
4. Double-click a paragraph, change one character and save: only that block changes; git diff shows one line.
5. Type `*`, `[`, line-start `#`, table `|`: escaped correctly and displayed literally after reopening.
6. **Headings**: Normal → Heading 3 → Normal; prefixes correct; surrounding blocks byte-identical; H1–H6 match the style sheet.
7. **Inline formatting**: select text and Ctrl+B / I / S / inline code; apply and remove correctly; nesting (bold containing italic) works.
8. **Bullets**: multiple paragraphs to list, toggle back, Enter new item, Tab two levels, Enter on empty item exits; source is a valid list.
9. **Numbering**: convert, insert/delete items, numbering stays continuous; nested levels number independently.
10. **Alignment**: all four write correct markers and render; reopen preserves; left writes no marker; other tools show content normally (alignment lost only).
11. **Tables**: insert 3×3, Tab navigation, add rows above/below, columns left/right, delete rows/columns, delete table; three column alignments; save as valid GFM and reopen correctly.
12. **Table formatting**: bold and links in cells work; `|` escaped; Enter behavior as designed.
13. Code blocks: toggle, language label, line breaks and fence conflicts correct.
14. Quote toggle and nested quotes correct.
15. All format and structure operations undo/redo; cursor position reasonable after undo.
16. Format operations change only related blocks; others byte-identical (diff verified).
17. Chinese IME continuous input, delete and undo work; composition never produces partial escapes.
18. Find highlight and jump correct.
19. Unsaved-close confirmation, external modification prompt and crash recovery work.
20. Light/dark themes, 50–200% zoom and 150% DPI layout correct.
21. 1MB document ≤1s; 5MB/20MB prompts; format commands ≤100ms.
22. Works offline; link and HTML security policies effective; settings/recent files/file association work.

## 9. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Paragraph alignment needs a non-standard marker | Other tools lose alignment | Comment marker degrades gracefully; documented in Help; Q1 confirmed |
| Word expectations vs Markdown limits (font size, merged cells) | Users feel it is “not like Word” | UI only shows available capabilities; disabled items explain why; Help lists boundaries |
| Complex list/table structure editing (selection restore, renumber) | Misaligned edits, dirty data | Source model is authoritative; per-block/per-table transactions; prototype first; automated tests |
| FlowDocument list/table quirks | Cursor jumps, style loss | Command-layer interception; custom edit layer if needed; redraw only affected blocks |
| Formatting increases diff size | Painful git review | Rewrite only affected blocks; keep original marker style; “minimal change” tests |
| Large files + format redraw | Lag | Progressive rendering; redraw only one block/table |
| IME and editing-state switching | Lost Chinese characters | Dedicated composition-event tests; do not switch read-only during composition |
| Single-file size / startup extraction | “Lightweight” expectation | Compressed single file + startup optimization; Tauri fallback (Q2) |
| Data safety | Document corruption | Atomic write, snapshots, external-change detection, single instance |

## 10. Open questions

| ID | Question | Recommendation | Alternative |
| --- | --- | --- | --- |
| Q1 | How to store paragraph alignment? | A. Invisible comment marker `<!-- align:center -->` (compatible, non-destructive) | B. HTML wrapper (more tools see alignment, may break inline syntax); C. Do not store (current view only) |
| Q2 | Adopt WPF as recommended? | WPF + .NET 8 (native Word-style commands) | Tauri (if single file <30MB or cross-platform is required) |
| Q3 | Deliver all specified formatting at once? | Yes, as P1 (18–22 person-days) | Split into “render + text” then formatting |
| Q4 | Accept GFM table limits (header required, no merge/width/background)? | Accept (portable and universal) | HTML table extension (poor compatibility) |
| Q5 | Product name | “DocLite” working title | User may choose another |
| Q6 | Formulas / Mermaid / legacy encodings | Formulas and Mermaid as source in P1, rendered in P4; GB18030 fallback | User may adjust |

Confirmation method: reply with the chosen option per ID, e.g. “Q1 A, Q2 agree WPF, Q3 as recommended, Q4 accept, rest as suggested”.

## Appendix A: Markdown ↔ Word formatting matrix

| Capability | Word-style entry | Stored syntax | Phase |
| --- | --- | --- | --- |
| Heading 1–6 | Home · Style gallery | `#` × n | P1 |
| Normal | Home · Style gallery | No prefix | P1 |
| Bold | Home · Font B | `**` | P1 |
| Italic | Home · Font I | `*` | P1 |
| Strikethrough | Home · Font S | `~~` | P1 |
| Inline code | Home · Font `<>` | Backticks | P1 |
| Bullets | Home · Paragraph | `- ` | P1 |
| Numbering | Home · Paragraph | `1. ` | P1 |
| Multi-level indent | Paragraph / Tab | 2 spaces per level | P1 |
| Paragraph alignment | Home · Paragraph | `<!-- align:… -->` | P1 |
| Quote | Home · Styles | `> ` | P1 |
| Code block | Home · Styles | Fence | P1 |
| Link | Insert · Link | `[]()` | P1 |
| Image | Insert · Image | `![]()` | P1 |
| Table | Insert · Table / Table Tools | GFM table | P1 |
| Horizontal rule | Insert · Horizontal rule | `---` | P1 |
| Task list | Home · Paragraph | `- [ ]` | P3 |
| Footnote | Insert · Footnote | `[^1]` | P3 |
| Find | Home · Edit | — | P1 |
| Replace | Home · Edit | — | P3 |
| Font size / font / color / highlight / underline | Markdown unsupported | Not offered (disabled with explanation) | — |
| Merged cells / column width / cell background / headers-footers | Markdown unsupported | Not offered | — |

## Appendix B: Test samples

1. CommonMark basics: headings, paragraphs, emphasis, nested emphasis, escapes.
2. GFM: tables (alignment/empty cells), task lists, strikethrough, bare URL autolinks.
3. Footnotes, nested quotes, multi-level mixed lists (ordered/unordered/task).
4. Code: fenced (with language), indented code, inline code containing backticks.
5. Chinese: mixed Chinese/English, full-width punctuation, emoji, long-line wrapping.
6. File forms: UTF-8 / BOM, GB18030, CRLF / LF, no trailing newline, empty file.
7. Special: YAML front matter, raw HTML, missing local image, remote image.
8. Format round-trip: bold/italic/strikethrough, heading level changes, list conversion and indent, renumber, alignment markers, table rows/columns and column alignment, inline formatting in cells.
9. Compatibility: alignment markers degrade in VS Code / Typora / GitHub preview (content normal, alignment lost).
10. Stress: generated 1MB / 5MB / 20MB documents; format command timing.
