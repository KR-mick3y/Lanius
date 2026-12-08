import { expect, it } from 'vitest';
import { changeRequestMethod } from './changeRequestMethod';
it('moves encoded query and markers to POST and back', () => {
 const get = 'GET /x?a=1&a=%26&b={{value}} HTTP/1.1\r\nHost: test\r\n\r\n';
 const post = changeRequestMethod(get, 'POST');
 expect(post).toContain('POST /x HTTP/1.1');
 expect(post).toContain('application/x-www-form-urlencoded');
 expect(post.endsWith('a=1&a=%26&b={{value}}')).toBe(true);
 expect(changeRequestMethod(post, 'GET')).toBe(get);
});
it('preserves arbitrary bodies and merges existing query parameters', () => {
 const json = 'POST / HTTP/1.1\r\nContent-Type: application/json\r\n\r\n{"a":1}';
 expect(changeRequestMethod(json, 'GET')).toBe(json);
 expect(changeRequestMethod('POST /?a=1 HTTP/1.1\nContent-Type: application/x-www-form-urlencoded\n\nb=2', 'GET')).toContain('GET /?a=1&b=2 HTTP/1.1');
});
