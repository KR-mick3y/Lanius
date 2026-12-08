export interface EmbeddedHtml { path: string; text: string }

/** Decode JSON strings once, without changing the captured response. */
export function embeddedHtml(body: string): EmbeddedHtml[] {
  if (body.length > 20 * 1024 * 1024) return [];
  let value: unknown;
  try { value = JSON.parse(body); } catch { return []; }
  const fields: EmbeddedHtml[] = [];
  const pending: { value: unknown; path: string; depth: number }[] = [{ value, path: '$', depth: 0 }];
  let visited = 0;
  while (pending.length && visited++ < 10000 && fields.length < 200) {
    const item = pending.pop()!;
    if (typeof item.value === 'string') {
      if (/^\s*(?:<!doctype\s+html\b|<(?:html|div|p|section|article|table|ul|ol|h[1-6]|span|a|img|form|style|header|main)\b[^>]*>)/i.test(item.value)) {
        fields.push({ path: item.path, text: item.value });
      }
    } else if (item.value && typeof item.value === 'object' && item.depth < 32) {
      const entries = Object.entries(item.value).slice(0, 10000);
      for (let i = entries.length - 1; i >= 0; i--) {
        const [key, child] = entries[i];
        const path = Array.isArray(item.value) ? `${item.path}[${key}]`
          : /^[a-zA-Z_$][\w$]*$/.test(key) ? `${item.path}.${key}` : `${item.path}[${JSON.stringify(key)}]`;
        pending.push({ value: child, path, depth: item.depth + 1 });
      }
    }
  }
  return fields;
}

/** A display-only combined view in JSON traversal order. */
export function htmlDisplayFields(body: string): EmbeddedHtml[] {
  const fields = embeddedHtml(body);
  return fields.length > 1
    ? [{ path: '*', text: fields.map((field) => field.text).join('\n\n') }, ...fields]
    : fields;
}
