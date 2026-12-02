# DocLite P3 · System Language Support 0.3.8

[中文](../P3-系统语言适配-0.3.8.md) | **English**

> English edition of the Chinese original.

Date: 2026-12-02
App: `doc-lite`, `com.doclite.app`
Build: `DocLite-Setup-0.3.8.exe` / `DocLite-Portable-0.3.8.exe`
Commit: `c22f3b1`

## 1. Goal

The 0.3.8 release makes the UI follow the system language by default:

- Greater China (Chinese system language, or region CN/HK/MO/TW) → Simplified Chinese.
- Everywhere else → English.
- The user can switch manually at any time; the choice is remembered.
- “Follow system” clears the manual choice and restores automatic detection.

## 2. Language rules

`src/i18n.ts` adds:

| Function | Purpose |
| --- | --- |
| `LanguagePreference` | `'zh' \| 'en' \| 'system'` |
| `isGreaterChinaLocale(locale)` | `zh-*` or region `CN/HK/MO/TW` → true |
| `detectLanguage()` | Browser locale fallback based on `navigator.language` |
| `browserLocale()` | Reads `navigator.languages` / `navigator.language` |
| `readLanguagePreference()` | Reads `doclite.language` |
| `resolveLanguage(preference, locale)` | Resolves the effective UI language |

Detection order:

1. If `doclite.language` is `zh` or `en`, use it.
2. Otherwise read the Electron locale from `app.getLocale()` via `app:locale`.
3. Fall back to `navigator.language`.
4. Apply the Greater China rule.

The main process also exposes `detectUiLanguage`, `uiLanguage` and `tr()` so native menus and dialogs follow the same language.

## 3. UI

- `App.tsx` keeps two states: `languagePreference` and `language`.
- On first mount it syncs `navigator.language`, then corrects with the Electron locale.
- Manual selection writes `doclite.language`; “Follow system” removes the key.
- The Help tab has a language menu on the right with three items:
  - 简体中文
  - English
  - 跟随系统 / Follow system
- The menu is widened to 178px and does not wrap.
- The button label shows the current effective language (“中文” or “English”).

## 4. Native integration

The main process localizes:

- application menu (File/Edit/View/Help and items);
- Save As / Export dialogs;
- file filters;
- unsaved-changes prompt;
- window title.

New IPC:

- `app:locale` — returns the Electron locale.
- `app:set-language` — updates the main-process language and rebuilds the menu.

`preload.js` exposes `getLocale()` and `setLanguage()`; `types.d.ts` declares them.

## 5. Verification

| Scenario | Expected | Result |
| --- | --- | --- |
| `--lang=en-US` first launch | English UI (Home/Insert/View/Help; button “中文”) | Pass |
| Manually choose 简体中文 | `doclite.language=zh`, refresh keeps Chinese | Pass |
| Choose Follow system | Back to English, key removed | Pass |
| `--lang=zh-CN` first launch | Chinese UI (开始/插入/视图/帮助; button “English”) | Pass |
| Manually choose English | Refresh keeps English | Pass |
| Choose Follow system | Back to Chinese | Pass |
| Packaged 0.3.8 in a clean temp directory | Starts, creates `DocLiteData`, Help shows `v0.3.8 · 体验改造版` | Pass |

Screenshots:

English system, English UI:

![English system, English UI](../P3-系统英文-0.3.8.png)

Language menu:

![Language menu](../P3-语言菜单-0.3.8.png)

Chinese system, Chinese UI:

![Chinese system, Chinese UI](../P3-系统中文-0.3.8.png)

Version card:

![Version card](../P3-版本-0.3.8.png)

## 6. Boundaries

- Only UI and native dialogs are localized in the 0.3.8 app build; repository Markdown documents are covered by the bilingual documentation set added after 0.3.8.
- The language preference is per user profile, not per document.
- Locale detection uses the OS locale; per-app language overrides in Windows are respected only if Electron reports them.
- The app does not translate user content or Markdown text.
