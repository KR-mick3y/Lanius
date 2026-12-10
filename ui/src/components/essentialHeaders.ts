import { splitMessage } from './bodyFormat';

// Preserve authentication, cookies, origin/referrer, content metadata and unknown
// application headers. Only recognized browser/transport noise is folded away.
const OPTIONAL = new Set(['user-agent', 'accept-language', 'accept-encoding', 'connection', 'proxy-connection', 'keep-alive', 'priority', 'dnt', 'sec-gpc', 'upgrade-insecure-requests', 'cache-control', 'pragma']);
export function isEssentialHeader(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return !OPTIONAL.has(lower) && !lower.startsWith('sec-ch-') && !lower.startsWith('sec-fetch-');
}
export function essentialHeaderPairs(headers: [string, string][]): [string, string][] {
  return headers.filter(([name]) => isEssentialHeader(name));
}
function headerBlocks(head: string): { first: string; blocks: string[] } {
  const [first, ...lines] = head.split(/\r?\n/);
  const blocks: string[] = [];
  for (const line of lines) {
    if (/^[ \t]/.test(line) && blocks.length) blocks[blocks.length - 1] += '\n' + line;
    else blocks.push(line);
  }
  return { first, blocks };
}
export function essentialMessage(raw: string): string {
  const { head, separator, body } = splitMessage(raw);
  const { first, blocks } = headerBlocks(head);
  const eol = head.includes('\r\n') ? '\r\n' : '\n';
  return [first, ...blocks.filter((line) => isEssentialHeader(line.split(':', 1)[0]))].join(eol) + separator + body;
}
/** Editing the folded view never silently deletes the hidden original headers. */
export function mergeHiddenHeaders(original: string, edited: string): string {
  const hidden = headerBlocks(splitMessage(original).head).blocks.filter((line) => !isEssentialHeader(line.split(':', 1)[0]));
  if (!hidden.length) return edited;
  const { head, separator, body } = splitMessage(edited);
  const names = new Set(headerBlocks(head).blocks.map((line) => line.split(':', 1)[0].toLowerCase()));
  const missing = hidden.filter((line) => !names.has(line.split(':', 1)[0].toLowerCase()));
  const eol = head.includes('\r\n') ? '\r\n' : '\n';
  return head + (missing.length ? eol + missing.join(eol) : '') + (separator || eol + eol) + body;
}
