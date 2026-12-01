import katex from 'katex';
import type { Node as PMNode } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';
import { formulaErrorCardHtml, type SyntaxEditRequest } from './syntaxTypes';

/**
 * ProseMirror node view for inline and display formulas.
 *
 * Rendering in the editor must use throwOnError so a malformed formula can be
 * replaced by the clickable error card instead of KaTeX's text fallback. The
 * document preview path (reading/compare/print) uses the same error card via
 * schema.renderMath.
 */
export class MathNodeView implements NodeView {
  node: PMNode;
  dom: HTMLElement;

  private readonly display: boolean;
  private readonly getPos: () => number | undefined;
  private readonly onOpenSyntaxEditor?: (request: SyntaxEditRequest) => void;

  constructor(
    node: PMNode,
    view: EditorView,
    getPos: () => number | undefined,
    onOpenSyntaxEditor?: (request: SyntaxEditRequest) => void
  ) {
    this.node = node;
    this.display = node.type.name === 'math_block';
    this.getPos = getPos;
    this.onOpenSyntaxEditor = onOpenSyntaxEditor;
    this.dom = document.createElement(this.display ? 'div' : 'span');
    this.dom.className = `${this.display ? 'math-block' : 'math-inline'} math-node-view`;
    this.dom.setAttribute('role', 'button');
    this.dom.tabIndex = 0;
    this.dom.title = document.documentElement.lang === 'en' ? 'Click to edit formula' : '点击编辑公式';
    this.dom.addEventListener('click', this.handleActivate);
    this.dom.addEventListener('keydown', this.handleKeyDown);
    this.render();
    void view;
  }

  private get latex(): string {
    return String(this.node.attrs.latex || '');
  }

  private render() {
    this.dom.innerHTML = '';
    this.dom.classList.remove('math-node-error');
    this.dom.dataset.latex = this.latex;
    if (!this.latex.trim()) {
      this.dom.classList.add('math-node-error');
      this.dom.innerHTML = formulaErrorCardHtml();
      return;
    }
    try {
      this.dom.innerHTML = katex.renderToString(this.latex, {
        throwOnError: true,
        displayMode: this.display,
        strict: 'ignore'
      });
    } catch {
      this.dom.classList.add('math-node-error');
      this.dom.innerHTML = formulaErrorCardHtml();
    }
  }

  private handleActivate = (event: Event) => {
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
    const rect = this.dom.getBoundingClientRect();
    this.onOpenSyntaxEditor({
      kind: this.display ? 'math_block' : 'math_inline',
      pos,
      value: this.latex,
      anchor: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
    });
  }

  update(node: PMNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.render();
    return true;
  }

  stopEvent(): boolean {
    return true;
  }

  ignoreMutation(): boolean {
    return true;
  }

  destroy() {
    this.dom.removeEventListener('click', this.handleActivate);
    this.dom.removeEventListener('keydown', this.handleKeyDown);
  }
}
