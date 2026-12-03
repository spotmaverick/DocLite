import { Schema } from 'prosemirror-model';
import { safeHref, safeImageSrc } from './url';
import { tableNodes } from 'prosemirror-tables';
import katex from 'katex';
import { formulaErrorCardHtml } from './syntaxTypes';
import { normalizeTableAttrs, tableClasses } from './tableStyle';

function renderMath(latex: string, displayMode: boolean): HTMLElement {
  const host = document.createElement(displayMode ? 'div' : 'span');
  host.className = displayMode ? 'math-block' : 'math-inline';
  host.dataset.latex = latex;
  try {
    if (!latex.trim()) throw new Error('Empty formula');
    host.innerHTML = katex.renderToString(latex, {
      throwOnError: true,
      displayMode,
      strict: 'ignore'
    });
  } catch {
    host.classList.add('math-node-error');
    host.innerHTML = formulaErrorCardHtml();
  }
  return host;
}

const tableNodeSpecs = tableNodes({
  tableGroup: 'block',
  cellContent: 'paragraph+',
  cellAttributes: {
    align: {
      default: 'left',
      getFromDOM(dom) {
        return (dom as HTMLElement).getAttribute('data-align') || 'left';
      },
      setDOMAttr(value, attrs) {
        attrs['data-align'] = value;
        attrs.style = `${attrs.style || ''}text-align:${value};`;
      }
    }
  }
});

const baseTableSpec = tableNodeSpecs.table;
tableNodeSpecs.table = {
  ...baseTableSpec,
  attrs: {
    tableStyle: { default: 'grid' },
    tableAlign: { default: 'left' },
    tableWidth: { default: 'full' }
  },
  parseDOM: [
    {
      tag: 'table',
      getAttrs(dom) {
        const element = dom as HTMLElement;
        const className = element.className || '';
        const styleMatch = (name: string) => className.match(new RegExp(`table-${name}-([\\w-]+)`))?.[1];
        return normalizeTableAttrs({
          tableStyle: element.dataset.tableStyle || styleMatch('style'),
          tableAlign: element.dataset.tableAlign || styleMatch('align'),
          tableWidth: element.dataset.tableWidth || styleMatch('width')
        });
      }
    }
  ],
  toDOM(node) {
    const attrs = normalizeTableAttrs(node.attrs);
    return [
      'table',
      {
        class: tableClasses(attrs),
        'data-table-style': attrs.tableStyle,
        'data-table-align': attrs.tableAlign,
        'data-table-width': attrs.tableWidth
      },
      ['tbody', 0]
    ];
  }
};

function textAlignToDOM(align: string | null) {
  return align && align !== 'left' ? { style: `text-align:${align}` } : {};
}

export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },

    text: {
      group: 'inline'
    },

    paragraph: {
      group: 'block',
      content: 'inline*',
      attrs: { textAlign: { default: null } },
      parseDOM: [
        {
          tag: 'p',
          getAttrs(dom) {
            const style = (dom as HTMLElement).style.textAlign;
            return { textAlign: style || null };
          }
        }
      ],
      toDOM(node) {
        return ['p', textAlignToDOM(node.attrs.textAlign as string | null), 0];
      }
    },

    heading: {
      group: 'block',
      content: 'inline*',
      defining: true,
      attrs: { level: { default: 1 }, textAlign: { default: null } },
      parseDOM: [
        {
          tag: 'h1',
          getAttrs(dom) {
            return { level: 1, textAlign: (dom as HTMLElement).style.textAlign || null };
          }
        },
        {
          tag: 'h2',
          getAttrs(dom) {
            return { level: 2, textAlign: (dom as HTMLElement).style.textAlign || null };
          }
        },
        {
          tag: 'h3',
          getAttrs(dom) {
            return { level: 3, textAlign: (dom as HTMLElement).style.textAlign || null };
          }
        },
        {
          tag: 'h4',
          getAttrs(dom) {
            return { level: 4, textAlign: (dom as HTMLElement).style.textAlign || null };
          }
        },
        {
          tag: 'h5',
          getAttrs(dom) {
            return { level: 5, textAlign: (dom as HTMLElement).style.textAlign || null };
          }
        },
        {
          tag: 'h6',
          getAttrs(dom) {
            return { level: 6, textAlign: (dom as HTMLElement).style.textAlign || null };
          }
        }
      ],
      toDOM(node) {
        const level = node.attrs.level as number;
        return [`h${level}`, textAlignToDOM(node.attrs.textAlign as string | null), 0];
      }
    },

    blockquote: {
      group: 'block',
      content: 'block+',
      defining: true,
      parseDOM: [{ tag: 'blockquote' }],
      toDOM() {
        return ['blockquote', 0];
      }
    },

    bullet_list: {
      group: 'block',
      content: 'list_item+',
      parseDOM: [{ tag: 'ul' }],
      toDOM() {
        return ['ul', 0];
      }
    },

    ordered_list: {
      group: 'block',
      content: 'list_item+',
      attrs: { order: { default: 1 } },
      parseDOM: [
        {
          tag: 'ol',
          getAttrs(dom) {
            const start = (dom as HTMLElement).getAttribute('start');
            return { order: start ? Number(start) : 1 };
          }
        }
      ],
      toDOM(node) {
        return node.attrs.order === 1 ? ['ol', 0] : ['ol', { start: node.attrs.order }, 0];
      }
    },

    list_item: {
      content: 'paragraph block*',
      defining: true,
      parseDOM: [{ tag: 'li' }],
      toDOM() {
        return ['li', 0];
      }
    },

    code_block: {
      group: 'block',
      content: 'text*',
      marks: '',
      code: true,
      defining: true,
      attrs: { language: { default: '' } },
      parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
      toDOM(node) {
        return ['pre', { 'data-language': node.attrs.language || '' }, ['code', 0]];
      }
    },

    math_inline: {
      inline: true,
      group: 'inline',
      atom: true,
      attrs: { latex: { default: '' } },
      parseDOM: [
        {
          tag: 'span.math-inline',
          getAttrs(dom) {
            return { latex: (dom as HTMLElement).getAttribute('data-latex') || '' };
          }
        }
      ],
      toDOM(node) {
        return { dom: renderMath(String(node.attrs.latex || ''), false) };
      }
    },

    math_block: {
      group: 'block',
      atom: true,
      attrs: { latex: { default: '' } },
      parseDOM: [
        {
          tag: 'div.math-block',
          getAttrs(dom) {
            return { latex: (dom as HTMLElement).getAttribute('data-latex') || '' };
          }
        }
      ],
      toDOM(node) {
        return { dom: renderMath(String(node.attrs.latex || ''), true) };
      }
    },

    hard_break: {
      inline: true,
      group: 'inline',
      selectable: false,
      parseDOM: [{ tag: 'br' }],
      toDOM() {
        return ['br'];
      }
    },

    image: {
      inline: true,
      group: 'inline',
      draggable: true,
      attrs: { src: {}, alt: { default: '' }, title: { default: '' } },
      parseDOM: [
        {
          tag: 'img[src]',
          getAttrs(dom) {
            const el = dom as HTMLImageElement;
            return { src: el.getAttribute('src'), alt: el.getAttribute('alt') || '', title: el.getAttribute('title') || '' };
          }
        }
      ],
      toDOM(node) {
        const src = safeImageSrc(node.attrs.src);
        const attrs = { alt: node.attrs.alt, title: node.attrs.title };
        return src ? ['img', { ...attrs, src }] : ['span', { class: 'image-invalid' }, node.attrs.alt || '图片'];
      }
    },

    horizontal_rule: {
      group: 'block',
      parseDOM: [{ tag: 'hr' }],
      toDOM() {
        return ['hr'];
      }
    },

    front_matter: {
      group: 'block',
      atom: true,
      attrs: { raw: { default: '' } },
      toDOM(node) {
        return ['div', { class: 'front-matter', 'data-raw': node.attrs.raw }, ['div', { class: 'front-matter-label' }, '文档属性']];
      }
    },

    raw_html: {
      group: 'block',
      atom: true,
      attrs: { raw: { default: '' } },
      toDOM(node) {
        return [
          'div',
          { class: 'raw-html', 'data-raw': node.attrs.raw },
          ['div', { class: 'raw-html-label' }, 'HTML（未渲染）'],
          ['pre', node.attrs.raw]
        ];
      }
    },

    ...tableNodeSpecs
  },

  marks: {
    strong: {
      parseDOM: [{ tag: 'strong' }, { tag: 'b' }],
      toDOM() {
        return ['strong', 0];
      }
    },
    em: {
      parseDOM: [{ tag: 'em' }, { tag: 'i' }],
      toDOM() {
        return ['em', 0];
      }
    },
    strike: {
      parseDOM: [{ tag: 's' }, { tag: 'del' }],
      toDOM() {
        return ['s', 0];
      }
    },
    code: {
      parseDOM: [{ tag: 'code' }],
      toDOM() {
        return ['code', 0];
      }
    },
    superscript: {
      parseDOM: [{ tag: 'sup' }],
      toDOM() {
        return ['sup', 0];
      }
    },
    subscript: {
      parseDOM: [{ tag: 'sub' }],
      toDOM() {
        return ['sub', 0];
      }
    },
    link: {
      attrs: { href: {}, title: { default: '' } },
      inclusive: false,
      parseDOM: [
        {
          tag: 'a[href]',
          getAttrs(dom) {
            const el = dom as HTMLAnchorElement;
            return { href: safeHref(el.getAttribute('href')), title: el.getAttribute('title') || '' };
          }
        }
      ],
      toDOM(node) {
        const href = safeHref(node.attrs.href);
        return ['a', href ? { href, title: node.attrs.title } : { class: 'link-disabled', title: node.attrs.title }, 0];
      }
    }
  }
});

export type BlockInfo = { raw: string; snapshot: string };
export const blockMeta = new WeakMap<object, BlockInfo>();
