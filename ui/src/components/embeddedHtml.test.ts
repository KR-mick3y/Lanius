import { expect, it } from 'vitest';
import { embeddedHtml, htmlDisplayFields } from './embeddedHtml';

it('decodes nested HTML strings once and preserves their whitespace', () => {
  const text = '    <div class="post">\n  <h2>모집공고</h2>\n</div>';
  const body = JSON.stringify({ message: 'success', data: [{ content: text }, { content: '<p>Second</p>' }] });
  expect(embeddedHtml(body)).toEqual([
    { path: '$.data[0].content', text },
    { path: '$.data[1].content', text: '<p>Second</p>' },
  ]);
  expect(JSON.parse(body).data[0].content).toBe(text);
});

it('leaves ordinary JSON, HTML responses and incomplete JSON alone', () => {
  for (const body of ['{"message":"success"}', '<html>page</html>', '{"content":"<p>partial', '{"value":"a < b"}']) {
    expect(embeddedHtml(body)).toEqual([]);
  }
});

it('handles special property names and excessive nesting safely', () => {
  expect(embeddedHtml(JSON.stringify({ 'a.b': '<p>test</p>' }))[0].path).toBe('$["a.b"]');
  expect(embeddedHtml('['.repeat(100) + '"<p>test</p>"' + ']'.repeat(100))).toEqual([]);
});

it('combines HTML in array order without rewriting markup or the original JSON', () => {
  const body = JSON.stringify({ data: [{ content: '<div>One</div>' }, { content: '<p>Two</p>' }] });
  expect(htmlDisplayFields(body)[0]).toEqual({ path: '*', text: '<div>One</div>\n\n<p>Two</p>' });
  expect(htmlDisplayFields(body).slice(1)).toEqual(embeddedHtml(body));
  expect(htmlDisplayFields('{"a":1}')).toEqual([]);
});
