import { splitMessage } from './bodyFormat';

/** Move encoded form parameters without decoding escapes or payload markers. */
export function changeRequestMethod(raw: string, method: 'GET' | 'POST'): string {
  const { head, separator, body } = splitMessage(raw);
  const lines = head.split(/\r?\n/);
  const match = /^(GET|POST) (\S+) (HTTP\/\S+)$/.exec(lines[0]);
  if (!match || match[1] === method) return raw;
  let target = match[2];
  let content = body;
  const type = lines.find((line) => /^content-type:/i.test(line))?.split(':').slice(1).join(':').trim().toLowerCase();
  // Never discard JSON, multipart, or arbitrary binary bodies to make a GET.
  if (method === 'GET' && body && type?.split(';')[0] !== 'application/x-www-form-urlencoded') return raw;
  let headers = lines.slice(1).filter((line) => !/^(content-length|transfer-encoding):/i.test(line));
  if (method === 'POST') {
    if (body && type?.split(';')[0] !== 'application/x-www-form-urlencoded') return raw;
    const q = target.indexOf('?');
    if (q >= 0) {
      content = [target.slice(q + 1), body].filter(Boolean).join('&');
      target = target.slice(0, q);
    }
    headers = headers.filter((line) => !/^content-type:/i.test(line));
    headers.push('Content-Type: application/x-www-form-urlencoded', `Content-Length: ${new TextEncoder().encode(content).length}`);
  } else {
    if (body) target += (target.includes('?') ? '&' : '?') + body;
    content = '';
    headers = headers.filter((line) => !/^content-type:/i.test(line));
  }
  const newline = head.includes('\r\n') ? '\r\n' : '\n';
  return [`${method} ${target} ${match[3]}`, ...headers].join(newline) + (separator || newline + newline) + content;
}
