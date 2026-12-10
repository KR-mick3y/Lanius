import { expect, it } from 'vitest';
import { essentialMessage, mergeHiddenHeaders } from './essentialHeaders';
it('folds browser metadata while preserving authentication, cookies and custom headers', () => {
  const raw = 'POST / HTTP/1.1\r\nHost: app.test\r\nUser-Agent: browser\r\nSec-Fetch-Site: same-origin\r\nAuthorization: Bearer token\r\nCookie: sid=1\r\nOrigin: https://app.test\r\nX-Csrf-Token: custom\r\nContent-Type: application/json\r\n\r\n{"x":1}';
  const shown = essentialMessage(raw);
  expect(shown).not.toMatch(/User-Agent|Sec-Fetch/);
  expect(shown).toContain('Authorization: Bearer token');
  expect(shown).toContain('Cookie: sid=1');
  expect(shown).toContain('X-Csrf-Token: custom');
  const edited = mergeHiddenHeaders(raw, shown.replace('{"x":1}', '{"x":2}'));
  expect(edited).toContain('User-Agent: browser');
  expect(edited).toContain('Sec-Fetch-Site: same-origin');
  expect(edited.endsWith('{"x":2}')).toBe(true);
  expect(essentialMessage(edited)).toBe(shown.replace('{"x":1}', '{"x":2}'));
});
it('does not mistake header-looking lines in a body for headers', () => {
  const raw = 'POST / HTTP/1.1\nHost: test\nUser-Agent: browser\n\nUser-Agent: body';
  expect(essentialMessage(raw)).toBe('POST / HTTP/1.1\nHost: test\n\nUser-Agent: body');
});
