# DocLite · Lightweight Markdown Desktop Editor

## Requirements and Design (v0.1 Review Draft — Archived)

[中文](../需求与设计-v0.1.md) | **English**

> **Archive note:** v0.1 is the first design draft. It was superseded by [v0.2](requirements-v0.2.md) after the 2026-11-30 instruction to benchmark Word and add bullets, numbering, headings, alignment and tables. This English edition is a condensed chapter-by-chapter record; the Chinese v0.1 file is the authoritative original.

| Item | Content |
| --- | --- |
| Version | v0.1 review draft |
| Date | 2026-11-30 |
| Status | Superseded by v0.2 |
| Target | Windows 10 21H2+ / Windows 11, x64 |
| Working directory | `D:\PC_DATA\workspace\md_editor` |

### Decision summary

1. **Form**: portable single-file Windows app (.NET 8 + WPF), no install, no runtime dependency, offline by default.
2. **Reading**: Markdown rendered as CommonMark + GFM in a Word-like paper page; reading is the default.
3. **Editing**: double-click to edit text in place; the first phase focuses on text, not Word-style formatting.
4. **Fidelity**: unedited blocks are emitted byte-for-byte; edits rewrite only the affected block.
5. **Phases**: P1 core reading/editing; P2 source and side-by-side views; P3 advanced features; P4 output.

## 0. User requests and design responses

v0.1 responded to the initial request for a lightweight Markdown editor that reads like Word, supports in-place text editing, preserves the source, and runs as a portable Windows app. The first phase deliberately limited formatting to what Markdown can store; Word-style bullets, numbering, headings, alignment and tables were added in v0.2.

## 1. Overview

### 1.1 Background

Markdown is widely used for engineering docs and READMEs, but Windows lacks a desktop tool that combines comfortable rendered reading with Word-like in-place editing without damaging the source.

### 1.2 Product goal

A portable, fast-starting Windows desktop app for .md files that offers rendered reading, in-place text editing, and source-preserving saves.

### 1.3 Design principles

1. **Word-like reading**: paper page, comfortable typography, familiar status bar.
2. **Rendering first**: the default is the typeset result, not the source.
3. **Source fidelity**: unedited bytes unchanged; only edited blocks rewritten; failed saves never damage the original.
4. **Only durable formatting**: no font size, color, merged cells or other Markdown-inexpressible features.
5. **Restraint**: single file, no install, no account, no cloud, offline, no telemetry.

### 1.4 Non-goals

- Full Word replacement or .docx editing.
- Markdown teaching/validation.
- Cloud sync, collaboration or mobile.
- Formatting Markdown cannot express.

### 1.5 Users and scenarios

| User | Scenario |
| --- | --- |
| Technical writer / engineer | Read and fix READMEs, design docs and API notes |
| Office user | Receive a .md file and edit it like a document |
| Maintainer | Fix typos with a minimal git diff |

## 2. Core interaction model

### 2.1 Three display modes

| Mode | Description | Phase |
| --- | --- | --- |
| Rendered | Typeset display; double-click to edit text | P1 |
| Source | Plain-text Markdown with monospace font and highlighting | P2 |
| Side-by-side | Source left, rendered right, synchronized scrolling | P2 |

### 2.2 Four interaction states

| State | Enter | Capabilities |
| --- | --- | --- |
| Reading | Default | Scroll, select, copy, open links |
| In-place text | Double-click a block | Insert/delete text, split/merge paragraphs |
| Table editing | Cursor enters a table | Edit cells, navigate with Tab |
| Source editing | Right-click “Edit source” | Edit the current block's Markdown source |

### 2.3 Editing boundaries (phase 1)

| Allowed | Not offered |
| --- | --- |
| Insert, delete, replace, plain-text paste | Font, size, color, highlight, underline |
| Enter split, Backspace merge, Shift+Enter soft break | Paragraph borders, shading, margins, columns, headers/footers |
| Undo/redo, find | Word-style bullets, numbering, headings, alignment, tables (added in v0.2) |

### 2.4 Input is literal

Characters typed in rendered view are literal and do not trigger Markdown syntax; they are escaped on save.

| Typed | Shown | Stored |
| --- | --- | --- |
| `*` | * | `\*` |
| `**注意**` | \*\*注意\*\* | `\*\*注意\*\*` |
| `[1](a)` | [1](a) | `\[1\]\(a\)` |
| `a\|b` in a table | a\|b | `a\|b` |
| `**x**` in code | \*\*x\*\* | as-is |
| `- 列表` at line start | - 列表 | `\- 列表` |

### 2.5 Format inheritance and cleanup

- New characters inherit the style of the character to the left.
- Deleting all text of an inline style removes its markers.
- Turning a format off removes the original markers first.

## 3. Functional requirements

### 3.1 Files

Open (dialog, drag-drop, recent, command line, association); atomic save; Save As with encoding; 10 recent files; encoding detection (BOM, strict UTF-8, GB18030 fallback); preserve CRLF/LF/CR; external modification detection; close confirmation; new document; crash snapshots; single instance; read-only open.

### 3.2 Views

Three display modes (P1 rendered only); paper/full-width; zoom 50%–200%; light/dark/follow-system themes; reading settings; find; full screen and outline in P2.

### 3.3 Rendering

Baseline CommonMark 0.30 + GFM + footnotes + YAML front matter. Headings, paragraphs, bold/italic, strikethrough, inline code, code blocks, quotes, lists, tables, links, images, horizontal rules and front matter render in a Word-like style. HTML is not executed; links allow http/https/mailto and relative md paths.

### 3.4 In-place text editing

Double-click to enter, select the word at the click, show a light blue block and cursor. Editing is limited to the current block. Supports characters, Backspace/Delete, arrows, Home/End, Ctrl+A/C/X/V/Z/Y; Enter splits; Shift+Enter soft-breaks. Paste is plain text; multi-line content outside code joins into one line. Commit on outside click, Ctrl+S, view switch or blur; Esc commits and exits. Undo uses block snapshots; IME composition does not commit or write to disk.

### 3.5 Context menu

Text selection: cut/copy/paste, link, edit source. Paragraph: quote, code block, edit source. Table: cell navigation. Link: open/copy. Image: copy/open in Explorer (P2).

### 3.6 Find

Ctrl+F find bar, live highlight, Enter next, Shift+Enter previous, Esc close, case-sensitive, “n of m”.

### 3.7 Status bar

Message | edit state | words | characters | encoding | line ending | mode | zoom.

### 3.8 Settings

General (theme, language, recent count, remote images, file association), reading (font/size/spacing/indent, code font, paper/full width), editing (snapshot interval, undo merge, paste hints), About (version, licenses, logs, shortcuts). Stored in `%APPDATA%\DocLite\settings.json`.

### 3.9 Shortcuts

Ctrl+O/S/Shift+S, Ctrl+N/W, Ctrl+F/F3/Shift+F3, Ctrl+Z/Y, Ctrl+B/I, Ctrl+K, Ctrl+plus/minus/0; F11 full screen in P2.

## 4. UI design

### 4.1 Layout

Standard window frame + in-app title row; ribbon with File/Home/Insert/View/Help; light gray workspace; centered A4 paper; status bar. P1 uses one continuous paper page; print pagination is P4.

### 4.2 Ribbon

| Tab | Groups |
| --- | --- |
| File | Backstage: open, new, save, save as, recent, settings, about, exit |
| Home | Clipboard; Font (bold/italic/strikethrough/inline code); Paragraph (quote); Styles; Edit (find) |
| Insert | Link, image, table, horizontal rule |
| View | Display mode, zoom, theme, reading settings |
| Help | Shortcuts, about, logs |

### 4.3 Typography (light theme)

Body Microsoft YaHei 11pt #1F2328, 1.65 line height, 8pt after; H1 22pt, H2 17pt, H3 14pt, H4–H6 12.5/11.5/11pt, all semibold/bold in blue-gray; inline code Consolas 10pt on #F2F4F7; code block Consolas 10pt on #F7F8FA with 6px radius; quote 3px #2B579A left bar; table header #F1F4F9; link #1A5FB4 underlined; A4 210mm with 25.4mm margins, workspace #EEF1F5.

### 4.4 Editing visuals

Active block light blue #E8F0FE with a 2px #2B579A left bar; editing hint above the block; table light blue border; unsaved dot after the filename.

### 4.5 Empty state and dialogs

Centered “Open Markdown file” and “New document”, recent list, drag-drop. Dialogs for encoding, external conflict, file locked, oversized file, invalid table, image failure. Errors are Chinese and actionable.

### 4.6 Mockups

`docs/界面示意-浏览态.png`, `编辑态`, `格式编辑`, `表格编辑`, `对照模式` (P2 preview).

## 5. Technical proposal

### 5.1 Selection

The original comparison recommended **C# + .NET 8 + WPF + Markdig** for native Word-style rich-text commands and Markdown source fidelity. Tauri was the size-first fallback; WinUI 3 and Electron were not adopted at the time. (The confirmed implementation later moved to Electron + React + ProseMirror.)

### 5.2 Architecture

Presentation (WPF): MainWindow, RibbonBar, DocumentSurface, StatusBar, MiniToolbar, dialogs.
Application: DocumentController, ViewModeManager, CommandBus, RecentFiles.
Domain: MdDocument/Block (RawSource, Ast, VisibleMap, IsDirty), EditSession, SourceMap, EscapeService, Serializer, UndoStack, SearchService.
Infrastructure: FileService, MarkdigAdapter, FlowDocumentBuilder, ThemeStyles, CodeHighlighter, ImageLoader, Logger.

### 5.3 Document model and fidelity

`MdDocument` holds file path, encoding, BOM, line endings, trailing newline and an ordered `Block[]`. Each `Block` holds kind, exact `RawSource`, `TrailingRaw`, AST, `VisibleMap`, alignment and dirty flag.

Open: bytes → encoding/BOM → source without newline normalization → parse with source spans → slice blocks → visible map → render.

Text edits locate source offsets through `VisibleMap` and insert escaped characters; format edits rewrite only affected blocks. Save concatenates `RawSource + TrailingRaw`; unedited blocks are verbatim; BOM, encoding, line endings and trailing newline are preserved; temp file + atomic replace.

Four invariants: unedited blocks byte-identical; edited blocks valid and render the same; format operations touch only affected blocks; a failed save never damages the original.

### 5.4 Render pipeline

Markdig CommonMark + GFM + footnotes + front matter; AST walk to FlowDocument paragraphs, lists, tables, hyperlinks and images; code blocks become shaded paragraphs with colored runs; themes and special elements follow the style sheet; rendering never modifies source.

### 5.5 Edit pipeline

Hit test → lock the block → filter commands → map selection to source → apply markers → re-parse and redraw the block → restore selection. Undo uses block snapshots; IME composition is not committed.

### 5.6 Escaping

Escape `\`, backtick, `*`, `_`, `[`, `]`, `<`, `>`, `~`, `|` in text; escape line-start `#`, `>`, `-`, `+`, digit+`.`/`)`; escape `|` in table cells; do not escape code; user-typed `<` is always escaped.

### 5.7 Performance

≤2MB full render with visible area first; 2–5MB progressive blocks; >5MB prompt; >20MB recommend another tool; editing redraws only the affected block.

### 5.8 Packaging

`dotnet publish -c Release -r win-x64 --self-contained` + single file + compression; portable exe; settings in `%APPDATA%\DocLite`; logs/snapshots in `%LOCALAPPDATA%\DocLite`; optional HKCU file association; optional code signing.

### 5.9 Structure

`src/DocLite.App` (WPF UI), `src/DocLite.Core` (model/parse/source map/escaping/serialization/search), `src/DocLite.Render` (AST→FlowDocument, themes, coloring, images), `tests/DocLite.Core.Tests`.

## 6. Non-functional requirements

Cold start ≤1.5s; 1MB first screen ≤1s; input latency ≤50ms P95; memory ≤220MB for 100KB; single file ≤80MB; format command ≤100ms; crash-safe; Win10 21H2+/Win11 x64 without admin; high-DPI 100–300%; no HTML execution, no scripts, protocol allowlist, no telemetry; keyboard accessible; Simplified Chinese resources; local logs without document content.

## 7. Phases

| Phase | Theme | Scope |
| --- | --- | --- |
| P0 | Design finalization | Review and confirm Q1–Q6 |
| P1 | Core reading/editing | Files, rendering, paper view, in-place text, undo, find, themes, zoom, single-file packaging |
| P2 | Three views | Source highlighting, side-by-side sync, outline, full-screen focus |
| P3 | Advanced | Task lists, footnotes, advanced tables, format painter, clear formatting, drag text, print preview |
| P4 | Output | Print/PDF, HTML export, KaTeX, Mermaid, SVG, spell check, multilingual |

## 8. P1 acceptance

1. Clean Windows 11 starts the exe without install or runtime; cold start ≤1.5s.
2. 20 sample files render correctly with no syntax leakage.
3. Open and save immediately: byte-identical including BOM, CRLF and trailing newline.
4. Change one character: only that block changes; git diff is one line.
5. Typing `*`, `[`, line-start `#`, table `|` escapes correctly.
6. Undo/redo, find, unsaved-close confirmation, external modification prompt and crash recovery work.
7. Light/dark themes, 50–200% zoom and 150% DPI layout correct.
8. 1MB document ≤1s; 5MB/20MB prompts; format commands ≤100ms.
9. Offline operation; link/HTML security; settings, recent files and file association work.

## 9. Risks

| Risk | Mitigation |
| --- | --- |
| Word expectations exceed Markdown capabilities | Only show available features; explain limits in Help |
| Source fidelity vs editing complexity | Source slices + block transactions + automated round-trip tests |
| Large files and redraw lag | Progressive rendering; redraw only affected blocks |
| IME composition loses characters | Dedicated composition tests; no state switch during composition |
| Single-file size / startup extraction | Compression and startup optimization; Tauri fallback |
| Data corruption | Atomic write, snapshots, external-change detection, single instance |

## 10. Open questions (v0.1)

| ID | Question | Recommendation |
| --- | --- | --- |
| Q1 | WPF vs Tauri vs Electron? | WPF + .NET 8 |
| Q2 | Ship reading + text editing first? | Yes, P1 |
| Q3 | Accept GFM table limits? | Accept |
| Q4 | Product name? | “DocLite” working title |
| Q5 | Formula/Mermaid handling? | Source display in P1, rendered later |
| Q6 | Legacy encodings? | GB18030 fallback |

These questions were carried into v0.2 and largely resolved there.

## Appendix A: Markdown ↔ Word matrix (v0.1)

Headings 1–6, Normal, bold, italic, strikethrough, inline code, quote, code block, link, image, table, horizontal rule, find. Bullets, numbering, paragraph alignment, task lists and footnotes were added in v0.2.

## Appendix B: Test samples

CommonMark basics; GFM tables/task lists/strikethrough/autolinks; footnotes and nested quotes/lists; fenced and indented code with backticks; mixed Chinese/English, full-width punctuation, emoji and long lines; UTF-8/BOM/GB18030/CRLF/LF/no trailing newline/empty files; front matter, raw HTML, missing and remote images; round-trip formatting; compatibility with VS Code/Typora/GitHub preview; 1MB/5MB/20MB stress tests.
