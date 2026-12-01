import mermaid from 'mermaid';

let initializedTheme = '';
let sequence = 0;

function ensureInitialized() {
  const theme = document.body?.dataset.theme === 'dark' ? 'dark' : 'base';
  if (initializedTheme === theme) return;
  initializedTheme = theme;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    htmlLabels: false,
    suppressErrorRendering: true,
    theme,
    fontFamily: '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif',
    themeVariables:
      theme === 'dark'
        ? undefined
        : {
            primaryColor: '#d6e7d2',
            primaryTextColor: '#1f3125',
            primaryBorderColor: '#4f7a52',
            lineColor: '#526c59',
            secondaryColor: '#c3dfc0',
            tertiaryColor: '#e7efe4',
            background: '#ffffff',
            mainBkg: '#ffffff',
            nodeBorder: '#7d9b81',
            clusterBkg: '#f4f8f3',
            clusterBorder: '#afcbb1',
            edgeLabelBackground: '#ffffff'
          }
  });
}

export function resetMermaidCache(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.mermaid-canvas').forEach((element) => {
    delete element.dataset.rendered;
  });
}

export async function hydrateMermaid(root: ParentNode | null): Promise<void> {
  if (!root) return;
  ensureInitialized();
  const nodes = Array.from(root.querySelectorAll<HTMLElement>('.mermaid-canvas[data-code]'));
  await Promise.all(
    nodes.map(async (element) => {
      const code = element.dataset.code || '';
      if (!code.trim()) {
        element.innerHTML = '<div class="mermaid-error">Mermaid 内容为空</div>';
        element.dataset.rendered = '1';
        return;
      }
      if (element.dataset.rendered === '1') return;
      const expected = code;
      const renderToken = `${Date.now()}-${sequence++}`;
      element.dataset.renderToken = renderToken;
      const renderId = `doclite-mermaid-${renderToken}`;
      try {
        const result = await mermaid.render(renderId, code);
        if ((element.dataset.code || '') !== expected || element.dataset.renderToken !== renderToken) return;
        element.innerHTML = result.svg;
        element.dataset.rendered = '1';
        element.classList.remove('mermaid-failed');
      } catch (error) {
        if ((element.dataset.code || '') !== expected || element.dataset.renderToken !== renderToken) return;
        element.innerHTML = `<div class="mermaid-error">Mermaid 解析失败：${escapeHtml(
          String((error as Error)?.message || error)
        )}</div>`;
        element.dataset.rendered = '1';
        element.classList.add('mermaid-failed');
      }
    })
  );
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[char];
  });
}
