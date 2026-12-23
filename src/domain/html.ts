import { generate, parse } from 'css-tree';
import { isTag, isText, type AnyNode } from 'domhandler';
import { parseDocument } from 'htmlparser2';

import { renderTemplateText, validateTemplate, type TemplateFields } from './templates';

const elements = new Set('a b blockquote br caption center code col colgroup dd del div dl dt em h1 h2 h3 h4 h5 h6 hr i li ol p pre s small span strong sub sup table tbody td tfoot th thead tr u ul'.split(' '));
const skipContents = new Set(['script', 'style', 'iframe', 'object', 'template', 'svg', 'math', 'noscript']);
const voidTags = new Set(['br', 'col', 'hr']);
const cssProperties = new Set(
  'background-color border border-color border-style border-width border-top border-right border-bottom border-left border-radius border-collapse border-spacing color display font font-family font-size font-style font-weight height letter-spacing line-height list-style-type margin margin-top margin-right margin-bottom margin-left max-width min-width padding padding-top padding-right padding-bottom padding-left text-align text-decoration text-indent text-transform vertical-align white-space width word-break'.split(' '),
);
const cssValue = /^(?:[-#%,. +/\w'"]|(?:rgb|rgba|hsl|hsla)\([-#%,. +/\w]+\))+$/i;
const selector = /^[a-zA-Z0-9_#., >+~*\-]+$/;
const httpsImage = /^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?(?:[/?#][^\s\u0000-\u001f\u007f\\<>"]*)?$/i;
const gmailImageProxy = /^https:\/\/ci\d+\.googleusercontent\.com\/(?:meips|proxy)\/[^#]+#(.+)$/i;
const attributeValues: Record<string, RegExp> = {
  class: /^[\w -]{1,180}$/,
  id: /^[\w-]{1,80}$/,
  align: /^(left|right|center|justify)$/i,
  valign: /^(top|middle|bottom|baseline)$/i,
  width: /^\d{1,4}%?$/,
  height: /^\d{1,4}%?$/,
  colspan: /^\d{1,2}$/,
  rowspan: /^\d{1,2}$/,
  cellpadding: /^\d{1,3}$/,
  cellspacing: /^\d{1,3}$/,
};

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character
  ));
}

function inlineStyle(value: string) {
  const declarations: string[] = [];
  const list = parse(value, { context: 'declarationList' });
  if (list.type !== 'DeclarationList') return '';
  list.children.forEach(node => {
    if (node.type !== 'Declaration') return;
    const property = node.property.toLowerCase();
    const candidate = generate(node.value);
    if (cssProperties.has(property) && cssValue.test(candidate) && !candidate.includes('/*')) {
      declarations.push(`${property}:${candidate}${node.important ? '!important' : ''}`);
    }
  });
  return declarations.join(';');
}

function stylesheet(value: string) {
  const sheet = parse(value, { context: 'stylesheet' });
  if (sheet.type !== 'StyleSheet') return '';
  const rules: string[] = [];
  sheet.children.forEach(node => {
    if (node.type !== 'Rule') return;
    const targets = generate(node.prelude);
    if (!selector.test(targets)) return;
    const declarations = node.block.children.toArray()
      .filter(child => child.type === 'Declaration').map(child => generate(child)).join(';');
    const style = inlineStyle(declarations);
    if (style) rules.push(`${targets}{${style}}`);
  });
  return rules.join('');
}

function safeStyle(value: string, sheet = false) {
  try {
    return sheet ? stylesheet(value) : inlineStyle(value);
  } catch {
    return '';
  }
}

function attributes(node: { name: string; attribs: Record<string, string> }) {
  return Object.entries(node.attribs).flatMap(([name, value]) => {
    if (name === 'style') {
      const style = safeStyle(value);
      return style ? [` style="${escapeHtml(style)}"`] : [];
    }
    if (name === 'href' && node.name === 'a' && /^(https:\/\/|mailto:)[^\s\u0000-\u001f\u007f]+$/i.test(value)) {
      return [` href="${escapeHtml(value)}"`];
    }
    if (name === 'alt' && node.name === 'img') {
      return [` alt="${escapeHtml(value)}"`];
    }
    if (Object.hasOwn(attributeValues, name) && attributeValues[name].test(value)) {
      return [` ${name}="${escapeHtml(value)}"`];
    }
    return [];
  }).join('');
}

type Fragment = { html: string; plain: string };

function renderNodes(nodes: AnyNode[], transform: (text: string) => string, depth = 0): Fragment {
  if (depth > 60) return { html: '', plain: '' };
  const fragment = { html: '', plain: '' };
  for (const node of nodes) {
    if (isText(node)) {
      const value = transform(node.data);
      fragment.html += escapeHtml(value);
      fragment.plain += value;
      continue;
    }
    if (!isTag(node) || skipContents.has(node.name)) continue;
    if (node.name === 'img') {
      const source = node.attribs.src?.trim() ?? '';
      const url = gmailImageProxy.exec(source)?.[1] ?? source;
      if (httpsImage.test(url)) fragment.html += `<img src="${escapeHtml(url)}"${attributes(node)}>`;
      continue;
    }
    const children = renderNodes(node.children, transform, depth + 1);
    if (!elements.has(node.name)) {
      fragment.html += children.html;
      fragment.plain += children.plain;
      continue;
    }
    const open = `<${node.name}${attributes(node)}>`;
    fragment.html += voidTags.has(node.name) ? open : `${open}${children.html}</${node.name}>`;
    const lineBreak = /^(br|div|p|h[1-6]|li|tr|blockquote|hr)$/.test(node.name);
    fragment.plain += `${node.name === 'li' ? '• ' : ''}${children.plain}${lineBreak ? '\n' : ''}`;
  }
  return fragment;
}

export function readableHtml(input: string) {
  return renderNodes(parseDocument(input.slice(0, 400_000)).children, text => text)
    .plain.trim().replace(/\n{3,}/g, '\n\n');
}

export function renderEmail(fields: TemplateFields, values: ReadonlyMap<string, string>, now: Date) {
  const template = validateTemplate(fields);
  const styles = parseDocument(template.head).children.flatMap(node => {
    if (isTag(node) && node.name === 'head') return node.children;
    return [node];
  }).filter(node => isTag(node) && node.name === 'style')
    .map(node => isTag(node) ? node.children.filter(isText).map(child => child.data).join('') : '')
    .map(value => safeStyle(value, true)).join('');
  const body = renderNodes(parseDocument(template.body).children, text => renderTemplateText(text, values, now));
  if (!body.plain.trim()) throw new Error('Add some readable text to the template body.');
  return {
    html: `<!doctype html><html><head><meta charset="utf-8">${styles ? `<style>${styles}</style>` : ''}</head><body>${body.html}</body></html>`,
    plain: body.plain.trim().replace(/\n{3,}/g, '\n\n'),
    subject: template.subject,
  };
}
