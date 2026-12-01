import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EditorView } from 'prosemirror-view';
import { TextSelection } from 'prosemirror-state';
import { schema } from './editor/schema';
import { Search, ChevronUp, ChevronDown, X, Replace } from 'lucide-react';
import { translate, type Language } from './i18n';

const MAX_MATCHES = 5000;

type FindTarget = 'editor' | 'source' | 'reading' | 'compare-render';
type ViewMode = 'render' | 'source' | 'compare' | 'reading';

interface TextMatch {
  kind: 'editor' | 'source';
  from: number;
  to: number;
}

interface ReadingMatch {
  kind: 'reading';
  startNode: Text;
  startOffset: number;
  endNode: Text;
  endOffset: number;
}

type FindMatch = TextMatch | ReadingMatch;

function isWordChar(char: string | undefined) {
  return Boolean(char && /[\p{L}\p{N}_]/u.test(char));
}

function wholeWordAt(text: string, index: number, length: number) {
  return !isWordChar(text[index - 1]) && !isWordChar(text[index + length]);
}

function textMatches(text: string, query: string, caseSensitive: boolean, wholeWord: boolean) {
  if (!query) return [];
  const haystack = caseSensitive ? text : text.toLocaleLowerCase();
  const needle = caseSensitive ? query : query.toLocaleLowerCase();
  const result: number[] = [];
  let from = 0;
  while (result.length < MAX_MATCHES) {
    const index = haystack.indexOf(needle, from);
    if (index < 0) break;
    if (!wholeWord || wholeWordAt(haystack, index, needle.length)) result.push(index);
    from = index + Math.max(needle.length, 1);
  }
  return result;
}

function collectEditorMatches(view: EditorView, query: string, caseSensitive: boolean, wholeWord: boolean): TextMatch[] {
  const matches: TextMatch[] = [];
  view.state.doc.descendants((node, pos) => {
    if (matches.length >= MAX_MATCHES) return false;
    if (!node.isText) return true;
    const text = node.text || '';
    for (const offset of textMatches(text, query, caseSensitive, wholeWord)) {
      matches.push({ kind: 'editor', from: pos + offset, to: pos + offset + query.length });
      if (matches.length >= MAX_MATCHES) return false;
    }
    return true;
  });
  return matches;
}

function collectSourceMatches(text: string, query: string, caseSensitive: boolean, wholeWord: boolean): TextMatch[] {
  return textMatches(text, query, caseSensitive, wholeWord).map((from) => ({
    kind: 'source' as const,
    from,
    to: from + query.length
  }));
}

function collectReadingMatches(query: string, caseSensitive: boolean, wholeWord: boolean, selector: string): ReadingMatch[] {
  const roots = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
    (root) => root.getClientRects().length > 0
  );
  const matches: ReadingMatch[] = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && matches.length < MAX_MATCHES) {
      const textNode = node as Text;
      if (textNode.parentElement?.closest('style, script, svg')) {
        node = walker.nextNode();
        continue;
      }
      const text = textNode.data;
      for (const offset of textMatches(text, query, caseSensitive, wholeWord)) {
        matches.push({
          kind: 'reading',
          startNode: textNode,
          startOffset: offset,
          endNode: textNode,
          endOffset: offset + query.length
        });
        if (matches.length >= MAX_MATCHES) break;
      }
      node = walker.nextNode();
    }
    if (matches.length >= MAX_MATCHES) break;
  }
  return matches;
}

function selectReadingMatch(match: ReadingMatch) {
  const range = document.createRange();
  range.setStart(match.startNode, match.startOffset);
  range.setEnd(match.endNode, match.endOffset);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  paintRange(range);
  const element = match.startNode.parentElement;
  element?.scrollIntoView({ block: 'center', inline: 'nearest' });
}

function clearFindHighlight() {
  try {
    (CSS as unknown as { highlights?: Map<string, unknown> }).highlights?.delete('doclite-find');
  } catch {
    // The CSS Highlight API is optional.
  }
  document.querySelector('.find-source-hit')?.remove();
}

function paintRange(range: Range) {
  try {
    const HighlightCtor = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    const highlights = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    if (!HighlightCtor || !highlights) return;
    highlights.set('doclite-find', new HighlightCtor(range));
  } catch {
    // Fall back to the browser selection when the Highlight API is missing.
  }
}

function paintEditorMatch(view: EditorView, match: TextMatch) {
  try {
    const start = view.domAtPos(match.from);
    const end = view.domAtPos(match.to);
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    paintRange(range);
    const block = view.dom.children[view.state.doc.resolve(match.from).index(0)];
    (block as HTMLElement | undefined)?.scrollIntoView({ block: 'center', inline: 'nearest' });
  } catch {
    // A DOM position can be unavailable during an editor transaction.
  }
}

function paintSourceLine(match: TextMatch, textarea: HTMLTextAreaElement, sourceText: string) {
  clearFindHighlight();
  const line = sourceText.slice(0, match.from).split('\n').length;
  const lineHeight = Number.parseFloat(window.getComputedStyle(textarea).lineHeight) || 20;
  const host = textarea.parentElement;
  if (!host) return;
  const hit = document.createElement('div');
  hit.className = 'find-source-hit';
  hit.style.top = `${18 + (line - 1) * lineHeight - textarea.scrollTop}px`;
  hit.style.height = `${lineHeight}px`;
  host.appendChild(hit);
}

export function FindBar({
  open,
  replaceOpen,
  viewMode,
  compareSide,
  onChangeCompareSide,
  viewRef,
  sourceRef,
  sourceText,
  onSourceChange,
  revision,
  onClose,
  onToggleReplace,
  language = 'zh'
}: {
  open: boolean;
  replaceOpen: boolean;
  viewMode: ViewMode;
  compareSide: 'source' | 'render';
  onChangeCompareSide: (side: 'source' | 'render') => void;
  viewRef: React.RefObject<EditorView | null>;
  sourceRef: React.RefObject<HTMLTextAreaElement | null>;
  sourceText: string;
  onSourceChange: (value: string) => void;
  revision: number;
  onClose: () => void;
  onToggleReplace: () => void;
  language?: Language;
}) {
  const t = (zh: string) => translate(language, zh);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [matches, setMatches] = useState<FindMatch[]>([]);
  const [index, setIndex] = useState(0);
  const resetKeyRef = useRef('');
  const selectFirstRef = useRef(true);

  const target: FindTarget =
    viewMode === 'source'
      ? 'source'
      : viewMode === 'compare'
        ? compareSide === 'source'
          ? 'source'
          : 'compare-render'
        : viewMode === 'reading'
          ? 'reading'
          : 'editor';

  const replaceDisabled = target === 'reading' || target === 'compare-render';

  useEffect(() => {
    if (!open) return;
    selectFirstRef.current = true;
    window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setMatches([]);
      setIndex(0);
      resetKeyRef.current = '';
      clearFindHighlight();
      return;
    }

    const resetKey = `${target}|${query}|${caseSensitive}|${wholeWord}`;
    const resetSelection = resetKey !== resetKeyRef.current;
    resetKeyRef.current = resetKey;
    if (resetSelection || !query) clearFindHighlight();

    let next: FindMatch[] = [];
    if (query) {
      if (target === 'editor') {
        const view = viewRef.current;
        if (view) next = collectEditorMatches(view, query, caseSensitive, wholeWord);
      } else if (target === 'source') {
        next = collectSourceMatches(sourceText, query, caseSensitive, wholeWord);
      } else {
        next = collectReadingMatches(
          query,
          caseSensitive,
          wholeWord,
          target === 'reading'
            ? '.workspace.view-reading .ProseMirror'
            : '.compare-render .ProseMirror'
        );
      }
    }

    setMatches(next);
    if (!next.length) clearFindHighlight();
    if (resetSelection) {
      setIndex(0);
      selectFirstRef.current = next.length > 0;
    } else {
      setIndex((current) => (next.length ? Math.min(current, next.length - 1) : 0));
    }

    if ((target === 'reading' || target === 'compare-render') && query && !next.length) {
      const timer = window.setTimeout(() => {
        const later = collectReadingMatches(
          query,
          caseSensitive,
          wholeWord,
          target === 'reading'
            ? '.workspace.view-reading .ProseMirror'
            : '.compare-render .ProseMirror'
        );
        if (!later.length) return;
        setMatches(later);
        setIndex(0);
        selectFirstRef.current = true;
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [open, target, query, caseSensitive, wholeWord, revision, sourceText, viewRef]);

  useEffect(() => {
    if (!open || !matches.length || !selectFirstRef.current) return;
    selectFirstRef.current = false;
    reveal(matches[0]);
  }, [matches]);

  const targetLabel =
    target === 'editor'
      ? t('渲染')
      : target === 'source'
        ? t('源码')
        : target === 'reading'
          ? t('阅读')
          : t('对照渲染');

  function reveal(match: FindMatch | undefined) {
    if (!match) return;
    if (match.kind === 'editor') {
      const view = viewRef.current;
      if (!view) return;
      const selection = TextSelection.create(view.state.doc, match.from, match.to);
      view.dispatch(view.state.tr.setSelection(selection));
      paintEditorMatch(view, match);
      return;
    }
    if (match.kind === 'source') {
      const textarea = sourceRef.current;
      if (!textarea) return;
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(match.from, match.to);
      const line = sourceText.slice(0, match.from).split('\n').length;
      const lineHeight = Number.parseFloat(window.getComputedStyle(textarea).lineHeight) || 20;
      textarea.scrollTop = Math.max(0, (line - 3) * lineHeight);
      paintSourceLine(match, textarea, sourceText);
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
      return;
    }
    if (match.kind !== 'reading') return;
    selectReadingMatch(match);
  }

  const move = (direction: 1 | -1) => {
    if (!matches.length) return;
    const nextIndex = (index + direction + matches.length) % matches.length;
    setIndex(nextIndex);
    reveal(matches[nextIndex]);
  };

  const replaceCurrent = () => {
    if (!matches.length || replaceDisabled) return;
    const match = matches[Math.min(index, matches.length - 1)];
    if (!match) return;
    if (match.kind === 'editor') {
      const view = viewRef.current;
      if (!view) return;
      const tr = replaceText
        ? view.state.tr.replaceWith(match.from, match.to, schema.text(replaceText))
        : view.state.tr.delete(match.from, match.to);
      view.dispatch(tr.scrollIntoView());
      view.focus();
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
      return;
    }
    if (match.kind === 'source') {
      const next = sourceText.slice(0, match.from) + replaceText + sourceText.slice(match.to);
      onSourceChange(next);
    }
  };

  const replaceAll = () => {
    if (!matches.length || replaceDisabled) return;
    if (matches[0]?.kind === 'editor') {
      const view = viewRef.current;
      if (!view) return;
      let tr = view.state.tr;
      for (let i = matches.length - 1; i >= 0; i -= 1) {
        const match = matches[i];
        if (match.kind !== 'editor') continue;
        tr = replaceText
          ? tr.replaceWith(match.from, match.to, schema.text(replaceText))
          : tr.delete(match.from, match.to);
      }
      view.dispatch(tr.scrollIntoView());
      view.focus();
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
      return;
    }
    if (matches[0]?.kind === 'source') {
      let next = sourceText;
      for (let i = matches.length - 1; i >= 0; i -= 1) {
        const match = matches[i];
        if (match.kind !== 'source') continue;
        next = next.slice(0, match.from) + replaceText + next.slice(match.to);
      }
      onSourceChange(next);
    }
  };

  const openReplace = () => {
    onToggleReplace();
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  return open ? (
    <div className={`findbar ${replaceOpen ? 'with-replace' : ''}`} role="search" aria-label={t('查找与替换')}>
      <div className="findbar-row">
        <Search size={15} className="findbar-icon" />
        <input
          ref={inputRef}
          className="findbar-input"
          value={query}
          placeholder={t('查找内容')}
          aria-label={t('查找内容')}
          onChange={(event) => {
            setQuery(event.target.value);
            selectFirstRef.current = true;
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (matches.length) move(event.shiftKey ? -1 : 1);
            } else if (event.key === 'Escape') {
              event.preventDefault();
              onClose();
            }
          }}
        />
        <span className="findbar-count" aria-live="polite">
          {query ? `${matches.length ? Math.min(index + 1, matches.length) : 0}/${matches.length}` : ''}
        </span>
        <button className="findbar-iconbtn" title={t('上一个')} aria-label={t('上一个')} onClick={() => move(-1)} disabled={!matches.length}>
          <ChevronUp size={15} />
        </button>
        <button className="findbar-iconbtn" title={t('下一个')} aria-label={t('下一个')} onClick={() => move(1)} disabled={!matches.length}>
          <ChevronDown size={15} />
        </button>
        <button
          className={`findbar-toggle ${caseSensitive ? 'active' : ''}`}
          title={t('区分大小写')}
          aria-pressed={caseSensitive}
          onClick={() => setCaseSensitive((value) => !value)}
        >
          Aa
        </button>
        <button
          className={`findbar-toggle ${wholeWord ? 'active' : ''}`}
          title={t('全字匹配')}
          aria-pressed={wholeWord}
          onClick={() => setWholeWord((value) => !value)}
        >
          {t('全词')}
        </button>
        {viewMode === 'compare' ? (
          <button
            className="findbar-toggle active"
            title={t('切换查找的栏')}
            onClick={() => onChangeCompareSide(compareSide === 'source' ? 'render' : 'source')}
          >
            {targetLabel}
          </button>
        ) : (
          <span className="findbar-target">{targetLabel}</span>
        )}
        <button className="findbar-iconbtn" title={t('替换')} aria-label={t('替换')} onClick={openReplace}>
          <Replace size={15} />
        </button>
        <button className="findbar-iconbtn" title={t('关闭查找')} aria-label={t('关闭查找')} onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      {replaceOpen ? (
        <div className="findbar-row findbar-replace-row">
          <span className="findbar-replace-label">{t('替换为')}</span>
          <input
            className="findbar-input"
            value={replaceText}
            placeholder={replaceDisabled ? t('当前预览只读不能替换') : t('替换内容')}
            aria-label={t('替换内容')}
            disabled={replaceDisabled}
            onChange={(event) => setReplaceText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
              }
            }}
          />
          <button className="findbar-action" onClick={replaceCurrent} disabled={!matches.length || replaceDisabled}>
            {t('替换')}
          </button>
          <button className="findbar-action" onClick={replaceAll} disabled={!matches.length || replaceDisabled}>
            {t('全部替换')}
          </button>
          {replaceDisabled ? <span className="findbar-hint">{t('预览只读')}</span> : null}
        </div>
      ) : null}
    </div>
  ) : null;
}
