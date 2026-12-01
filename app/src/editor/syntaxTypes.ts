export type SyntaxNodeKind = 'math_inline' | 'math_block' | 'mermaid';

export interface SyntaxAnchor {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SyntaxEditRequest {
  kind: SyntaxNodeKind;
  pos: number;
  value: string;
  anchor: SyntaxAnchor;
}

export function formulaErrorCardHtml(): string {
  return '<div class="syntax-error-card" role="button" tabindex="0"><span class="i18n-zh">【公式语法错误，点击修正】</span><span class="i18n-en">[Formula syntax error. Click to fix]</span></div>';
}

export function mermaidErrorCardHtml(): string {
  return '<div class="syntax-error-card mermaid-error-card" role="button" tabindex="0"><span class="i18n-zh">【Mermaid 语法错误，点击修正】</span><span class="i18n-en">[Mermaid syntax error. Click to fix]</span></div>';
}
