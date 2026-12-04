import { EditorState } from 'prosemirror-state';
import { EditorView, type NodeView } from 'prosemirror-view';
import { keymap } from 'prosemirror-keymap';
import { baseKeymap, toggleMark, setBlockType, chainCommands } from 'prosemirror-commands';
import { history, undo, redo } from 'prosemirror-history';
import { splitListItem, liftListItem, sinkListItem } from 'prosemirror-schema-list';
import { tableEditing, goToNextCell } from 'prosemirror-tables';
import { Fragment, Node as PMNode, Slice } from 'prosemirror-model';
import { schema } from './schema';
import { parseMarkdown } from './markdown';
import { hydrateMermaid } from './mermaid';
import { MathNodeView } from './mathNodeView';
import type { SyntaxEditRequest } from './syntaxTypes';

export type PasteMode = 'rich' | 'plain' | 'markdown' | 'image';

const listItem = schema.nodes.list_item;

const markKeymap = keymap({
  'Mod-b': toggleMark(schema.marks.strong),
  'Mod-i': toggleMark(schema.marks.em),
  'Mod-Alt-c': toggleMark(schema.marks.code),
  'Mod-Alt-1': setBlockType(schema.nodes.heading, { level: 1 }),
  'Mod-Alt-2': setBlockType(schema.nodes.heading, { level: 2 }),
  'Mod-Alt-3': setBlockType(schema.nodes.heading, { level: 3 }),
  'Mod-Alt-0': setBlockType(schema.nodes.paragraph)
});

const enterCommand = chainCommands(
  splitListItem(listItem),
  (baseKeymap as Record<string, any>).Enter
);

const tabCommand = chainCommands(
  goToNextCell(1),
  sinkListItem(listItem)
);

const shiftTabCommand = chainCommands(
  goToNextCell(-1),
  liftListItem(listItem)
);

const structureKeymap = keymap({
  Enter: enterCommand,
  Tab: tabCommand,
  'Shift-Tab': shiftTabCommand,
  'Mod-z': undo,
  'Mod-y': redo,
  'Mod-Shift-z': redo
});

function insertPlainText(view: EditorView, text: string) {
  const normalized = text.replace(/\r\n?/g, '\n');
  if (!normalized) return;
  const lines = normalized.split('\n');
  if (lines.length === 1) {
    const tr = view.state.tr.insertText(normalized);
    view.dispatch(tr);
    return;
  }
  const inline: PMNode[] = [];
  lines.forEach((line, index) => {
    if (index > 0) inline.push(schema.nodes.hard_break.create());
    if (line) inline.push(schema.text(line));
  });
  const paragraph = schema.nodes.paragraph.create(null, inline);
  view.dispatch(view.state.tr.replaceSelection(new Slice(Fragment.from(paragraph), 0, 0)));
}

function insertMarkdownText(view: EditorView, text: string) {
  if (!text.trim()) return;
  const parsed = parseMarkdown(text);
  if (!parsed.doc.content.size) return;
  view.dispatch(view.state.tr.replaceSelection(new Slice(parsed.doc.content, 0, 0)));
}

function insertClipboardImage(view: EditorView, file: File) {
  if (!file.type.startsWith('image/')) return;
  const from = view.state.selection.from;
  const reader = new FileReader();
  reader.onload = () => {
    const src = String(reader.result || '');
    if (!src.startsWith('data:image/')) return;
    const node = schema.nodes.image.create({ src, alt: '粘贴图片', title: '' });
    const current = view.state;
    const pos = Math.min(from, current.doc.content.size);
    view.dispatch(current.tr.insert(pos, node).scrollIntoView());
  };
  reader.readAsDataURL(file);
}

class CodeBlockNodeView implements NodeView {
  node: PMNode;
  dom: HTMLElement;
  contentDOM: HTMLElement;
  private pre: HTMLElement;
  private preview: HTMLElement | null = null;
  private readonly getPos: () => number | undefined;
  private readonly onOpenSyntaxEditor?: (request: SyntaxEditRequest) => void;

  constructor(
    node: PMNode,
    getPos: () => number | undefined,
    onOpenSyntaxEditor?: (request: SyntaxEditRequest) => void
  ) {
    this.node = node;
    this.getPos = getPos;
    this.onOpenSyntaxEditor = onOpenSyntaxEditor;
    this.dom = document.createElement('div');
    this.dom.className = 'code-block-view';
    this.pre = document.createElement('pre');
    this.pre.className = 'code-block-pre';
    this.contentDOM = this.pre;
    this.dom.appendChild(this.pre);
    this.syncMermaid();
  }

  private get isMermaid() {
    return String(this.node.attrs.language || '').toLowerCase() === 'mermaid';
  }

  private syncMermaid() {
    if (!this.isMermaid) {
      this.preview?.remove();
      this.preview = null;
      this.dom.classList.remove('mermaid-code-view');
      return;
    }
    this.dom.classList.add('mermaid-code-view');
    if (!this.preview) {
      this.preview = document.createElement('div');
      this.preview.className = 'mermaid-node-preview';
      this.preview.setAttribute('role', 'button');
      this.preview.tabIndex = 0;
      this.preview.title = document.documentElement.lang === 'en' ? 'Click to edit Mermaid source' : '点击编辑 Mermaid 源码';
      const label = document.createElement('div');
      label.className = 'mermaid-node-label';
      label.innerHTML =
        '<span class="i18n-zh">Mermaid 图 · 点击图形编辑</span><span class="i18n-en">Mermaid diagram · click to edit</span>';
      const canvas = document.createElement('div');
      canvas.className = 'mermaid-canvas';
      canvas.contentEditable = 'false';
      this.preview.append(label, canvas);
      this.preview.addEventListener('click', this.handleActivate);
      this.preview.addEventListener('keydown', this.handleKeyDown);
      this.dom.insertBefore(this.preview, this.pre);
    }
    const canvas = this.preview.querySelector<HTMLElement>('.mermaid-canvas');
    if (!canvas) return;
    const code = this.node.textContent;
    if (canvas.dataset.code === code && canvas.dataset.rendered === '1') return;
    canvas.dataset.code = code;
    delete canvas.dataset.rendered;
    delete canvas.dataset.renderToken;
    window.setTimeout(() => {
      if (this.node.textContent === code) void hydrateMermaid(this.dom);
    }, 40);
  }

  private handleActivate = (event: Event) => {
    if (!this.isMermaid) return;
    event.preventDefault();
    event.stopPropagation();
    this.openEditor();
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    this.openEditor();
  };

  private openEditor() {
    if (!this.onOpenSyntaxEditor) return;
    const pos = this.getPos();
    if (typeof pos !== 'number') return;
    const anchorElement = this.preview || this.dom;
    const rect = anchorElement.getBoundingClientRect();
    this.onOpenSyntaxEditor({
      kind: 'mermaid',
      pos,
      value: this.node.textContent,
      anchor: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
    });
  }

  stopEvent(event: Event): boolean {
    return Boolean(this.preview && this.preview.contains(event.target as Node));
  }

  update(node: PMNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.syncMermaid();
    return true;
  }

  ignoreMutation(mutation: any): boolean {
    return mutation.type === 'selection' || (this.preview?.contains(mutation.target as Node) ?? false);
  }

  destroy() {
    this.preview?.removeEventListener('click', this.handleActivate);
    this.preview?.removeEventListener('keydown', this.handleKeyDown);
  }
}

export function buildPlugins() {
  return [
    history(),
    markKeymap,
    structureKeymap,
    keymap(baseKeymap),
    tableEditing()
  ];
}

export function createEditorState(doc: PMNode): EditorState {
  return EditorState.create({
    doc,
    schema,
    plugins: buildPlugins()
  });
}

export interface EditorHandle {
  view: EditorView;
  getDoc(): PMNode;
  focus(): void;
}

export interface EditorMountOptions {
  getPasteMode?: () => PasteMode;
  onOpenSyntaxEditor?: (request: SyntaxEditRequest) => void;
}

function createEditorView(
  element: HTMLElement,
  initialState: EditorState,
  dispatchTransaction: (state: EditorState) => void,
  options: EditorMountOptions
): EditorView {
  let view: EditorView;
  view = new EditorView(element, {
    state: initialState,
    dispatchTransaction(tr) {
      const next = view.state.apply(tr);
      view.updateState(next);
      dispatchTransaction(next);
    },
    handlePaste(_view, event, slice) {
      const mode = options.getPasteMode?.() || 'rich';
      if (mode === 'rich') return false;
      const clipboard = event.clipboardData;
      if (!clipboard) return false;

      if (mode === 'image') {
        const image = Array.from(clipboard.items).find((item) => item.type.startsWith('image/'));
        const file = image?.getAsFile();
        if (!file) return false;
        insertClipboardImage(view, file);
        event.preventDefault();
        return true;
      }

      if (mode === 'markdown') {
        const text = clipboard.getData('text/markdown') || clipboard.getData('text/plain');
        if (!text) return false;
        insertMarkdownText(view, text);
        event.preventDefault();
        return true;
      }

      if (mode === 'plain') {
        const text = clipboard.getData('text/plain') || slice.content.textBetween(0, slice.content.size, '\n', '\n');
        if (!text) return false;
        insertPlainText(view, text);
        event.preventDefault();
        return true;
      }

      return false;
    },
    nodeViews: {
      code_block: (node, _view, getPos) =>
        new CodeBlockNodeView(node, getPos, options.onOpenSyntaxEditor),
      math_inline: (node, editorView, getPos) =>
        new MathNodeView(node, editorView, getPos, options.onOpenSyntaxEditor),
      math_block: (node, editorView, getPos) =>
        new MathNodeView(node, editorView, getPos, options.onOpenSyntaxEditor)
    },
    attributes: {
      class: 'ProseMirror doclite-editor',
      spellcheck: 'false'
    }
  });
  return view;
}

export function mountEditor(
  element: HTMLElement,
  initialDoc: PMNode,
  dispatchTransaction: (state: EditorState) => void,
  options: EditorMountOptions = {}
): EditorHandle {
  let state = createEditorState(initialDoc);
  const view = createEditorView(
    element,
    state,
    (next) => {
      state = next;
      dispatchTransaction(next);
    },
    options
  );

  return {
    view,
    getDoc: () => view.state.doc,
    focus: () => view.focus()
  };
}

/**
 * Mount another view on an existing editor state. Both views stay editable and
 * share one document/selection/history state; callers must push every new state
 * into the other view with `view.updateState(nextState)`.
 */
export function mountEditorAtState(
  element: HTMLElement,
  state: EditorState,
  dispatchTransaction: (state: EditorState) => void,
  options: EditorMountOptions = {}
): EditorView {
  return createEditorView(element, state, dispatchTransaction, options);
}

export function resetEditor(view: EditorView, doc: PMNode) {
  view.updateState(createEditorState(doc));
}
