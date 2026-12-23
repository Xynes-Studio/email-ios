import { readableHtml, renderEmail } from '../src/domain/html';
import { templateVariables, validateTemplate } from '../src/domain/templates';

const now = new Date(2026, 11, 22, 23, 59, 59);
const fields = {
  name: 'Update',
  subject: 'Daily update',
  head: '<style>h1 { color: navy; } p { background: url(https://invalid.example/a) }</style>',
  body: '<h1>${date("YYYY-MM-DD")}</h1><p>Hello ${name}. ${date("dddd, MMMM D")}</p>',
};

test('renders named fields and both date formats from one local timestamp', () => {
  const result = renderEmail(fields, new Map([['name', 'R&D <team>']]), now);
  expect(result.html).toContain('Hello R&amp;D &lt;team&gt;. Tuesday, December 22');
  expect(result.html).toContain('<h1>2026-12-22</h1>');
  expect(result.html).toContain('<style>h1{color:navy}</style>');
  expect(result.html).not.toContain('invalid.example');
  expect(result.plain).toBe('2026-12-22\nHello R&D <team>. Tuesday, December 22');
  expect(renderEmail(fields, new Map([['name', 'Team']]), new Date(2026, 11, 23)).plain)
    .toContain('2026-12-23');
});

test('lists named fields once and surfaces incomplete values', () => {
  expect(templateVariables('<p>${name} ${name} ${date("MM/DD/YYYY")}</p>')).toEqual(['name']);
  expect(() => renderEmail(fields, new Map(), now)).toThrow('Enter a value for name.');
});

test.each([
  '<p>${work()}</p>', '<p>${name</p>', '<a href="https://example.com/${name}">link</a>',
  '<p>${date("TTTT")}</p>',
])('rejects invalid body syntax in %s', body => {
  expect(() => validateTemplate({ ...fields, body })).toThrow();
});

test('removes active content and keeps safe email markup', () => {
  const input = {
    ...fields,
    head: '<style>@import "https://example.com"; .report { color: red; position:fixed }</style>',
    body: '<script>bad()</script><img src="javascript:bad()"><img src="http://example.com/banner"><img src="//example.com/banner"><img src="data:image/png;base64,abc"><img src="https://example.com@other.example/banner"><img width="50" height="40"><a href="javascript:bad()">Hi</a><p onclick="bad()" style="color:green; background-image:url(https://example.com)">${name}</p>',
  };
  const { html } = renderEmail(input, new Map([['name', '<img onerror=bad()>']]), now);
  expect(html).toContain('<a>Hi</a>');
  expect(html).toContain('<p style="color:green">&lt;img onerror=bad()&gt;</p>');
  expect(html).not.toMatch(/<script|<img|onclick=|javascript:|https:\/\/|position:/);
});

test('preserves a copied Gmail header image using its original HTTPS URL', () => {
  const { html, plain } = renderEmail({
    ...fields,
    body: '<table><tr><td><img width="600" height="123" style="width:6.25in;height:1.2847in" src="https://ci3.googleusercontent.com/meips/cached#https://cdn.example.com/header.jpg?v=1&amp;size=600" alt="Header &amp; logo" onerror="bad()" srcset="https://other.example/image.jpg 2x"></td></tr></table><p>Hello</p>',
  }, new Map(), now);
  expect(html).toContain('<td><img src="https://cdn.example.com/header.jpg?v=1&amp;size=600" width="600" height="123" style="width:6.25in;height:1.2847in" alt="Header &amp; logo"></td>');
  expect(html).not.toMatch(/googleusercontent|onerror|srcset|<\/img>/);
  expect(plain).toBe('Hello');
});

test('reads Inbox HTML as text without loading active content', () => {
  expect(readableHtml('<p>🚀 &amp; hello</p><script>ignored</script><p>world</p>')).toBe('🚀 & hello\nworld');
});
