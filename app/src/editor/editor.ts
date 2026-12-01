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

  constructor(node: PMNode) {
    this.node = node;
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
      const label = document.createElement('div');
      label.className = 'mermaid-node-label';
      label.textContent = 'Mermaid 图 · 下方源码可编辑';
      const canvas = document.createElement('div');
      canvas.className = 'mermaid-canvas';
      canvas.contentEditable = 'false';
      this.preview.append(label, canvas);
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

  update(node: PMNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.syncMermaid();
    return true;
  }

  ignoreMutation(mutation: any): boolean {
    return mutation.type === 'selection' || (this.preview?.contains(mutation.target as Node) ?? false);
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

export function mountEditor(
  element: HTMLElement,
  initialDoc: PMNode,
  dispatchTransaction: (state: EditorState) => void,
  options: { getPasteMode?: () => PasteMode } = {}
): EditorHandle {
  let state = createEditorState(initialDoc);
  const view = new EditorView(element, {
    state,
    dispatchTransaction(tr) {
      const next = view.state.apply(tr);
      view.updateState(next);
      state = next;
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
      code_block: (node) => new CodeBlockNodeView(node)
    },
    attributes: {
      class: 'ProseMirror doclite-editor',
      spellcheck: 'false'
    }
  });

  return {
    view,
    getDoc: () => state.doc,
    focus: () => view.focus()
  };
}

export function resetEditor(view: EditorView, doc: PMNode) {
  view.updateState(createEditorState(doc));
}
