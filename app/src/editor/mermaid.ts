import mermaid from 'mermaid';
import { mermaidErrorCardHtml } from './syntaxTypes';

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
            // Keep diagrams visually identical in light and eye-care modes.
            // Eye care only tints the page/background, never foreground art.
            primaryColor: '#f1f4f9',
            primaryTextColor: '#1f2328',
            primaryBorderColor: '#8c959f',
            lineColor: '#57606a',
            secondaryColor: '#eef1f5',
            tertiaryColor: '#ffffff',
            background: '#ffffff',
            mainBkg: '#ffffff',
            nodeBorder: '#8c959f',
            clusterBkg: '#f6f8fa',
            clusterBorder: '#d0d7de',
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
        element.innerHTML = mermaidErrorCardHtml();
        element.dataset.rendered = '1';
        element.classList.add('mermaid-failed');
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
      } catch {
        if ((element.dataset.code || '') !== expected || element.dataset.renderToken !== renderToken) return;
        element.innerHTML = mermaidErrorCardHtml();
        element.dataset.rendered = '1';
        element.classList.add('mermaid-failed');
      }
    })
  );
}
