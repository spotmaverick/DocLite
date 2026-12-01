export type SourceFontKey = 'mono' | 'yahei' | 'song' | 'kai' | 'serif';

export const SOURCE_FONT_KEY = 'doclite.sourceFont';

export const SOURCE_FONTS: ReadonlyArray<{ key: SourceFontKey; label: string; labelEn: string; stack: string }> = [
  {
    key: 'mono',
    label: '等宽 Consolas',
    labelEn: 'Monospace (Consolas)',
    stack: "'Cascadia Code', 'JetBrains Mono', 'Consolas', 'Courier New', monospace"
  },
  {
    key: 'yahei',
    label: '微软雅黑',
    labelEn: 'Microsoft YaHei',
    stack: "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif"
  },
  {
    key: 'song',
    label: '宋体',
    labelEn: 'SimSun',
    stack: "SimSun, 'Songti SC', 'Noto Serif CJK SC', serif"
  },
  {
    key: 'kai',
    label: '楷体',
    labelEn: 'KaiTi',
    stack: "KaiTi, 'Kaiti SC', STKaiti, serif"
  },
  {
    key: 'serif',
    label: '系统衬线',
    labelEn: 'System serif',
    stack: "Georgia, 'Times New Roman', 'Noto Serif CJK SC', serif"
  }
];

export function readSourceFont(): SourceFontKey {
  try {
    const stored = localStorage.getItem(SOURCE_FONT_KEY);
    if (stored && SOURCE_FONTS.some((font) => font.key === stored)) return stored as SourceFontKey;
  } catch {
    // Ignore malformed or unavailable local preferences.
  }
  return 'mono';
}

export function sourceFontStack(key: SourceFontKey): string {
  return SOURCE_FONTS.find((font) => font.key === key)?.stack || SOURCE_FONTS[0].stack;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return map[char];
  });
}

const INLINE_PATTERN =
  '(`[^`\\n]+`|\\*\\*[^*\\n]+\\*\\*|__[^_\\n]+__|~~[^~\\n]+~~|!\\[[^\\]\\n]*\\]\\([^)\\n]*\\)|\\[[^\\]\\n]+\\]\\([^)\\n]*\\)|<https?:\\/\\/[^>\\s]+>|\\*[^*\\n]+\\*|_[^_\\n]+_|\\$[^$\\n]+\\$)';

function inlineHtml(text: string): string {
  const tokenPattern = new RegExp(INLINE_PATTERN, 'g');
  let result = '';
  let last = 0;

  for (const match of text.matchAll(tokenPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    result += escapeHtml(text.slice(last, index));

    if (token.startsWith('`') && token.endsWith('`')) {
      result += `<span class="md-inline-code">${escapeHtml(token.slice(1, -1))}</span>`;
    } else if (token.startsWith('**') && token.endsWith('**')) {
      result += `<strong class="md-strong">${escapeHtml(token.slice(2, -2))}</strong>`;
    } else if (token.startsWith('__') && token.endsWith('__')) {
      result += `<strong class="md-strong">${escapeHtml(token.slice(2, -2))}</strong>`;
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      result += `<span class="md-strike">${escapeHtml(token.slice(2, -2))}</span>`;
    } else if (token.startsWith('*') && token.endsWith('*')) {
      result += `<em class="md-em">${escapeHtml(token.slice(1, -1))}</em>`;
    } else if (token.startsWith('_') && token.endsWith('_')) {
      result += `<em class="md-em">${escapeHtml(token.slice(1, -1))}</em>`;
    } else if (token.startsWith('$') && token.endsWith('$')) {
      result += `<span class="md-math-inline">${escapeHtml(token)}</span>`;
    } else if (token.startsWith('<http')) {
      result += `<span class="md-link">${escapeHtml(token)}</span>`;
    } else {
      const link = token.match(/^(!?)\[([^\]]*)\]\(([^)]*)\)$/);
      if (link) {
        const image = Boolean(link[1]);
        const prefix = image ? '!' : '';
        const textPart = `${prefix}[${link[2]}]`;
        result += `<span class="${image ? 'md-image' : 'md-link'}"><span class="md-link-text">${escapeHtml(textPart)}</span><span class="md-link-url">(${escapeHtml(link[3])})</span></span>`;
      } else {
        result += escapeHtml(token);
      }
    }

    last = index + token.length;
  }

  result += escapeHtml(text.slice(last));
  return result;
}

function tableHtml(line: string, rule: boolean): string {
  const parts = line.split('|');
  const html = parts
    .map((part, index) => {
      const separator = index > 0 ? '<span class="md-table-sep">|</span>' : '';
      return separator + `<span class="${rule ? 'md-table-rule' : 'md-table-cell'}">${inlineHtml(part)}</span>`;
    })
    .join('');
  return html;
}

export function highlightMarkdown(source: string): string {
  // Very large files stay editable; skip syntax coloring rather than freezing the editor.
  if (source.length > 300_000) return escapeHtml(source);

  let fence: { char: string; length: number } | null = null;
  let commentBlock = false;
  const lines = source.split('\n');

  const rendered = lines.map((line) => {
    if (fence) {
      const close = line.trim().match(/^(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) {
        fence = null;
        return `<span class="md-fence">${escapeHtml(line)}</span>`;
      }
      return line ? `<span class="md-codeblock">${escapeHtml(line)}</span>` : '';
    }

    const fenceStart = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (fenceStart) {
      fence = { char: fenceStart[2][0], length: fenceStart[2].length };
      return `<span class="md-fence">${escapeHtml(line)}</span>`;
    }

    if (commentBlock) {
      if (line.includes('-->')) commentBlock = false;
      return `<span class="md-comment">${escapeHtml(line)}</span>`;
    }
    if (line.trimStart().startsWith('<!--')) {
      if (!line.includes('-->')) commentBlock = true;
      return `<span class="md-comment">${escapeHtml(line)}</span>`;
    }

    const heading = line.match(/^(\s*)(#{1,6})([ \t]+)(.*)$/);
    if (heading) {
      const level = heading[2].length;
      return `${heading[1]}<span class="md-heading-mark md-h${level}-mark">${heading[2]}</span>${heading[3]}<span class="md-heading-text md-h${level}">${inlineHtml(heading[4])}</span>`;
    }

    const quote = line.match(/^(\s*(?:>[ \t]?)+)(.*)$/);
    if (quote) {
      return `<span class="md-quote-mark">${escapeHtml(quote[1])}</span><span class="md-quote">${inlineHtml(quote[2])}</span>`;
    }

    const list = line.match(/^(\s*)([-+*]|\d+[.)])([ \t]+)(.*)$/);
    if (list) {
      const task = list[4].match(/^(\[[ xX]\])([ \t]+)(.*)$/);
      const content = task
        ? `<span class="md-task">${escapeHtml(task[1])}</span>${task[2]}${inlineHtml(task[3])}`
        : inlineHtml(list[4]);
      return `${list[1]}<span class="md-list-mark">${escapeHtml(list[2])}</span>${list[3]}${content}`;
    }

    if (/^\s*\|/.test(line)) {
      return tableHtml(line, /^\s*\|?[\s:|-]+\|?\s*$/.test(line));
    }

    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      return `<span class="md-rule">${escapeHtml(line)}</span>`;
    }

    if (/^\s*\$\$.*\$\$\s*$/.test(line)) {
      return `<span class="md-math-block">${escapeHtml(line)}</span>`;
    }

    return inlineHtml(line);
  });

  return rendered.join('\n') + (source.endsWith('\n') ? '&#8203;' : '');
}
