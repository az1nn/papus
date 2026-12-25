import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkFrontmatter from 'remark-frontmatter';
import { validPatchRange, type TextPatch } from './core';
import katex from 'katex';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import yamlLanguage from 'highlight.js/lib/languages/yaml';
import YAML from 'yaml';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('python', python);
hljs.registerLanguage('yaml', yamlLanguage);


interface MdNode {
  type: string; value?: string; depth?: number; url?: string; lang?: string;
  ordered?: boolean; checked?: boolean | null; children?: MdNode[];
  position?: { start?: { offset?: number }; end?: { offset?: number } };
}
export interface TextSpan { start: number; end: number; text: string }
export interface RenderResult { html: string; spans: TextSpan[]; warnings: string[]; diagrams: string[] }
const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkFrontmatter, ['yaml']);

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] as string);
}
function safeAnchor(href?: string): string | null {
  return href && /^#[A-Za-z0-9_-]+$/.test(href) ? href : null;
}
export const MAX_PREVIEW_CODE_UNITS = 1_048_576;
export function parsePreview(source: string): RenderResult {
  if (source.length > MAX_PREVIEW_CODE_UNITS) return {
    html: '<p>Preview pausado: documento grande. Todo o Source permanece intacto.</p>',
    spans: [], warnings: ['Preview acima de 1 MiB desabilitado sem truncar o documento.'],
    diagrams: []
  };
  const spans: TextSpan[] = [];
  const warnings: string[] = [];
  const diagrams: string[] = [];
  const ast = parser.parse(source) as unknown as MdNode;
  function children(node: MdNode): string {
    return (node.children ?? []).map(child => render(child, node)).join('');
  }
  function render(node: MdNode, parent?: MdNode): string {
    const value = node.value ?? '';
    switch (node.type) {
      case 'root': return children(node);
      case 'text': {
        const start = node.position?.start?.offset;
        const end = node.position?.end?.offset;
        const allowed = parent && ['paragraph', 'heading', 'tableCell'].includes(parent.type) &&
          parent.children?.length === 1 && typeof start === 'number' && typeof end === 'number' &&
          validPatchRange(source, start, end) && source.slice(start, end) === value;
        if (allowed && value.length) {
          spans.push({ start: start as number, end: end as number, text: value });
          return '<span class="md-correctable" data-start="' + start + '" data-end="' + end +
            '" title="Clique para corrigir texto">' + escapeHtml(value) + '</span>';
        }
        return escapeHtml(value);
      }
      case 'paragraph': return '<p>' + children(node) + '</p>';
      case 'heading': {
        const level = Math.min(6, Math.max(1, node.depth ?? 1));
        return '<h' + level + '>' + children(node) + '</h' + level + '>';
      }
      case 'emphasis': return '<em>' + children(node) + '</em>';
      case 'strong': return '<strong>' + children(node) + '</strong>';
      case 'delete': return '<del>' + children(node) + '</del>';
      case 'inlineCode': return '<code>' + escapeHtml(value) + '</code>';
      case 'code': {
        const language = (node.lang ?? '').toLowerCase();
        if (language === 'mermaid') {
          if (value.length > 20_000) {
            warnings.push('Diagrama Mermaid grande demais: exibido como texto.');
            return '<pre><code>' + escapeHtml(value) + '</code></pre>';
          }
          const index = diagrams.push(value) - 1;
          return '<div class="md-mermaid-slot" data-diagram="' + index + '"><pre>Renderizando Mermaid offline…</pre></div>';
        }
        if (value.length > 100_000) {
          warnings.push('Realce desabilitado para código grande; conteúdo preservado.');
          return '<pre><code>' + escapeHtml(value) + '</code></pre>';
        }
        const known = hljs.getLanguage(language);
        const highlighted = known ? hljs.highlight(value, { language, ignoreIllegals: true }).value : escapeHtml(value);
        return '<pre><code class="hljs">' + highlighted + '</code></pre>';
      }
      case 'blockquote': return '<blockquote>' + children(node) + '</blockquote>';
      case 'list': return node.ordered ? '<ol>' + children(node) + '</ol>' : '<ul>' + children(node) + '</ul>';
      case 'listItem': return '<li>' + (typeof node.checked === 'boolean' ?
        '<input type="checkbox" disabled ' + (node.checked ? 'checked' : '') + ' /> ' : '') + children(node) + '</li>';
      case 'link': {
        const href = safeAnchor(node.url);
        if (!href) {
          if (node.url) warnings.push('Link externo exibido sem navegação automática.');
          return '<span class="md-untrusted-link">' + children(node) + '</span>';
        }
        return '<a href="' + escapeHtml(href) + '">' + children(node) + '</a>';
      }
      case 'image':
        warnings.push('Imagem externa bloqueada para proteger dados locais.');
        return '<span class="md-blocked-image">[imagem: ' + escapeHtml(value) + ']</span>';
      case 'table': {
        const rows = node.children ?? [];
        const head = rows[0] ? '<thead>' + tableRow(rows[0], true) + '</thead>' : '';
        const body = rows.slice(1).map(row => tableRow(row, false)).join('');
        return '<table>' + head + '<tbody>' + body + '</tbody></table>';
      }
      case 'tableRow': return tableRow(node, false);
      case 'tableCell': return '<td>' + children(node) + '</td>';
      case 'thematicBreak': return '<hr />';
      case 'break': return '<br />';
      case 'yaml': {
        try {
          const parsed = YAML.parse(value, { maxAliasCount: 32 }) as unknown;
          return '<details><summary>YAML frontmatter (somente Source)</summary><pre>' +
            escapeHtml(JSON.stringify(parsed, null, 2) ?? '') + '</pre></details>';
        } catch {
          warnings.push('Frontmatter YAML inválido; texto original preservado.');
          return '<details><summary>YAML inválido</summary><pre>' + escapeHtml(value) + '</pre></details>';
        }
      }
      case 'math': return '<div class="md-math">' + katex.renderToString(value, { displayMode: true, throwOnError: false, trust: false, output: 'mathml' }) + '</div>';
      case 'inlineMath': return katex.renderToString(value, { displayMode: false, throwOnError: false, trust: false, output: 'mathml' });
      case 'html':
        warnings.push('HTML incorporado foi neutralizado.');
        return '<pre class="md-escaped-html">' + escapeHtml(value) + '</pre>';
      case 'definition': return '';
      default:
        warnings.push('Nó Markdown não suportado: ' + node.type);
        return node.children ? children(node) : escapeHtml(value);
    }
  }
  function tableRow(node: MdNode, header: boolean): string {
    const tag = header ? 'th' : 'td';
    return '<tr>' + (node.children ?? []).map(cell => '<' + tag + '>' + children(cell) + '</' + tag + '>').join('') + '</tr>';
  }
  return { html: render(ast), spans, warnings: Array.from(new Set(warnings)), diagrams };
}

export interface PreviewPatchMessage {
  kind: 'papus.md.preview.patch.v1'; token: string; expectedRevision: number;
  start: number; end: number; expectedText: string; newText: string;
}
export function validatePreviewMessage(
  value: unknown, token: string, revision: number, spans: readonly TextSpan[], source: string
): { ok: true; patch: TextPatch } | { ok: false; reason: string } {
  if (!value || typeof value !== 'object') return { ok: false, reason: 'Mensagem inválida.' };
  const m = value as Partial<PreviewPatchMessage>;
  if (m.kind !== 'papus.md.preview.patch.v1' || m.token !== token)
    return { ok: false, reason: 'Canal de Preview inválido.' };
  if (m.expectedRevision !== revision) return { ok: false, reason: 'Preview desatualizado.' };
  if (!Number.isSafeInteger(m.start) || !Number.isSafeInteger(m.end) ||
      typeof m.start !== 'number' || typeof m.end !== 'number' || !validPatchRange(source, m.start, m.end))
    return { ok: false, reason: 'Intervalo não autorizado.' };
  const allowed = spans.some(span => span.start === m.start && span.end === m.end && span.text === m.expectedText);
  if (!allowed || source.slice(m.start, m.end) !== m.expectedText)
    return { ok: false, reason: 'Correção estrutural ou ambígua recusada.' };
  if (typeof m.newText !== 'string' || m.newText.length > 100_000 ||
      /[\r\n\0<>[\]{}*#_!\\~|]/.test(m.newText) ||
      m.newText.includes(String.fromCharCode(96)) || /^[-+>]/.test(m.newText))
    return { ok: false, reason: 'O Preview aceita apenas texto simples. Edite estruturas no Source.' };
  return { ok: true, patch: { start: m.start, end: m.end, expectedRevision: revision, expectedText: m.expectedText, text: m.newText } };
}

function previewBridge() {
  // Trusted parent may request a small, plain-text delta in an already mapped span.
  // This avoids reparsing and reloading a 1 MiB iframe on every safe keystroke.
  window.addEventListener('message', event => {
    if (event.source !== window.parent) return;
    const data = event.data;
    if (!data || data.kind !== 'papus.md.preview.render-delta.v1') return;
    const root = document.documentElement;
    const reply = (ok: boolean) => window.parent.postMessage({
      kind: 'papus.md.preview.render-ack.v1', token: root.dataset.token,
      revision: data.toRevision, ok
    }, '*');
    const from = Number(root.dataset.revision);
    if (data.token !== root.dataset.token ||
        data.fromRevision !== from || data.toRevision !== from + 1 ||
        !Number.isSafeInteger(data.start) || !Number.isSafeInteger(data.end) ||
        data.start < 0 || data.end < data.start ||
        typeof data.expectedText !== 'string' ||
        typeof data.inserted !== 'string' || data.inserted.length > 4096 ||
        !/^[\p{L}\p{N}\p{M}\p{Zs}]*$/u.test(data.inserted) ||
        document.querySelector('.md-inline-editor')) {
      reply(false);
      return;
    }
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.md-correctable'));
    const target = elements.find(element =>
      Number(element.dataset.start) <= data.start &&
      data.end <= Number(element.dataset.end));
    if (!target) { reply(false); return; }
    const start = Number(target.dataset.start);
    const end = Number(target.dataset.end);
    const relativeStart = data.start - start, relativeEnd = data.end - start;
    // HTML parsers can split large text into several Text nodes. Apply a small
    // replacement to the affected node instead of recreating the entire span.
    // If the delta crosses a node boundary, reject and let the parent reparse.
    let offset = 0;
    let affected: Text | null = null;
    let affectedOffset = 0;
    for (const child of target.childNodes) {
      if (!(child instanceof Text)) { reply(false); return; }
      const nextOffset = offset + child.length;
      if (!affected && relativeStart >= offset && relativeEnd <= nextOffset) {
        affected = child;
        affectedOffset = relativeStart - offset;
      }
      offset = nextOffset;
    }
    const removed = relativeEnd - relativeStart;
    const shift = data.inserted.length - removed;
    if (!affected || offset !== end - start || offset + shift <= 0 ||
        affected.substringData(affectedOffset, removed) !== data.expectedText) {
      reply(false);
      return;
    }
    affected.replaceData(affectedOffset, removed, data.inserted);
    // Same-length replacements need no offset-attribute writes.
    if (shift !== 0) {
      target.dataset.end = String(end + shift);
      for (const element of elements) {
        if (element === target) continue;
        const elementStart = Number(element.dataset.start), elementEnd = Number(element.dataset.end);
        if (elementStart >= data.end) {
          element.dataset.start = String(elementStart + shift);
          element.dataset.end = String(elementEnd + shift);
        }
      }
    }
    root.dataset.revision = String(data.toRevision);
    reply(true);
  });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const span = event.target.closest('.md-correctable') as HTMLElement | null;
    if (!span) return;
    const original = span.textContent ?? '';
    const edit = document.createElement('textarea');
    edit.value = original; edit.rows = 2; edit.setAttribute('aria-label', 'Corrigir texto no Preview');
    const accept = document.createElement('button'); accept.textContent = 'Aplicar correção';
    const cancel = document.createElement('button'); cancel.textContent = 'Cancelar';
    const editor = document.createElement('div'); editor.className = 'md-inline-editor';
    editor.append(edit, accept, cancel); span.replaceWith(editor); edit.focus();
    cancel.addEventListener('click', () => editor.replaceWith(span));
    accept.addEventListener('click', () => {
      window.parent.postMessage({
        kind: 'papus.md.preview.patch.v1', token: document.documentElement.dataset.token,
        expectedRevision: Number(document.documentElement.dataset.revision),
        start: Number(span.dataset.start), end: Number(span.dataset.end),
        expectedText: original, newText: edit.value
      }, '*');
      accept.disabled = true; accept.textContent = 'Enviado';
    });
  });
}

/** iframe must use sandbox="allow-scripts", NEVER allow-same-origin. */
export function frameHtml(content: string, token: string, revision: number): string {
  const safeToken = token.replace(/[^A-Za-z0-9]/g, '');
  const script = '(' + previewBridge.toString() + ')()';
  return '<!doctype html><html data-token="' + safeToken + '" data-revision="' + revision + '"><head>' +
    '<meta charset="utf-8" /><meta http-equiv="Content-Security-Policy" content="' +
    "default-src 'none'; connect-src 'none'; img-src data:; font-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" +
    safeToken + "'; form-action 'none'; base-uri 'none'; object-src 'none'" + '" />' +
    '<style>html{color:#203047;background:#fff;font:15px/1.65 system-ui,sans-serif}body{padding:22px;max-width:960px;margin:auto}h1,h2,h3{line-height:1.3}pre{white-space:pre-wrap;background:#f1f5f8;padding:12px;border-radius:8px}code{background:#eef3f7;padding:1px 3px}blockquote{border-left:3px solid #9db8c9;padding-left:13px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d0d9e0;padding:7px}.md-correctable{cursor:text;border-bottom:1px dashed #4b8f88}.md-untrusted-link,.md-blocked-image{color:#6f7283}.md-inline-editor{display:grid;gap:6px}.md-inline-editor textarea{width:100%;min-height:55px}.md-inline-editor button{padding:6px;border:1px solid #678;background:#eef}.md-math{white-space:pre-wrap}.md-mermaid-image{max-width:100%;height:auto}.hljs-keyword,.hljs-selector-tag{color:#995db6}.hljs-string,.hljs-attr{color:#2b7853}.hljs-number,.hljs-literal{color:#bd6044}</style>' +
    '</head><body>' + content + '<script nonce="' + safeToken + '">' + script + '</script></body></html>';
}
