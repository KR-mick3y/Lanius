/** One host/URL pattern per non-empty line; # comments and duplicate lines are ignored. */
export function scopeFilePatterns(text: string): { line: number; pattern: string }[] {
  const seen = new Set<string>();
  return text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).flatMap((value, index) => {
    const pattern = value.trim();
    if (!pattern || pattern.startsWith('#') || seen.has(pattern)) return [];
    seen.add(pattern);
    return [{ line: index + 1, pattern }];
  });
}
