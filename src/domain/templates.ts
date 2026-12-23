import dayjs from 'dayjs';
import { parseDocument } from 'htmlparser2';
import { isTag, isText, type AnyNode } from 'domhandler';

export type Template = {
  id: string;
  name: string;
  subject: string;
  head: string;
  body: string;
  updatedAt: number;
};

export type TemplateFields = Pick<Template, 'name' | 'subject' | 'head' | 'body'>;

const expression = /\$\{([^{}]*)\}/g;
const dateCall = /^date\((["'])([^"']+)\1\)$/;
const variableName = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;
const formatTokens = /(?:\[[^\[\]\r\n]+\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|dd|d|HH|H|hh|h|mm|m|ss|s|SSS|ZZ|Z|A|a|[ /,.:\-])/g;

function parseExpression(value: string) {
  if (variableName.test(value)) return { kind: 'variable', name: value } as const;
  const match = value.match(dateCall);
  if (match && match[2].length <= 80 && match[2].replace(formatTokens, '') === '') {
    return { kind: 'date', format: match[2] } as const;
  }
  throw new Error('Use a named field or date("YYYY-MM-DD") in template text.');
}

function inspectText(text: string, visit: (part: ReturnType<typeof parseExpression>) => void) {
  for (const match of text.matchAll(expression)) visit(parseExpression(match[1]));
  if (text.replace(expression, '').includes('${')) {
    throw new Error('A template field is missing its closing brace.');
  }
}

function visitNodes(nodes: AnyNode[], names: Set<string>, depth = 0) {
  if (depth > 60) throw new Error('The template HTML is nested too deeply.');
  for (const node of nodes) {
    if (isText(node)) {
      inspectText(node.data, part => {
        if (part.kind === 'variable') names.add(part.name);
      });
    } else if (isTag(node)) {
      if (Object.values(node.attribs).some(value => value.includes('${'))) {
        throw new Error('Put template fields in body text, outside HTML attributes.');
      }
      if (!['style', 'script'].includes(node.name)) visitNodes(node.children, names, depth + 1);
    }
  }
}

export function templateVariables(body: string) {
  const names = new Set<string>();
  visitNodes(parseDocument(body).children, names);
  return Array.from(names);
}

export function renderTemplateText(text: string, values: ReadonlyMap<string, string>, now: Date) {
  inspectText(text, () => {});
  return text.replace(expression, (_match, source: string) => {
    const part = parseExpression(source);
    if (part.kind === 'date') return dayjs(now).format(part.format);
    const value = values.get(part.name);
    if (value === undefined || !value.trim()) throw new Error(`Enter a value for ${part.name}.`);
    return value;
  });
}

export function validateTemplate(fields: TemplateFields): TemplateFields {
  const name = fields.name.trim();
  const subject = fields.subject.trim();
  if (!name || name.length > 80) throw new Error('Enter a template name of up to 80 characters.');
  if (!subject || subject.length > 160 || /[\r\n\u0000-\u001f\u007f]/.test(fields.subject)) {
    throw new Error('Enter a single-line subject of up to 160 characters.');
  }
  if (!fields.body.trim() || fields.body.length > 60_000 || fields.head.length > 16_000) {
    throw new Error('Enter a body under 60,000 characters and keep the HTML head under 16,000.');
  }
  templateVariables(fields.body);
  return { ...fields, name, subject };
}
