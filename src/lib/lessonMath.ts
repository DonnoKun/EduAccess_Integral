export type MathSegment = { text: string; math: boolean; display?: boolean };

/** Read legacy and current delimiters without treating code or escaped money as formulas. */
export function mathSegments(text: string): MathSegment[] {
  const pattern = /(`{3,})[\s\S]*?\1|`[^`\n]*`|\$\$([\s\S]*?)\$\$|\\+\[([\s\S]*?)\\+\]|\\+\(([\s\S]*?)\\+\)|(?<![\\$])\$(?!\$)([^\n$]+?)(?<!\\)\$(?!\$)/g;
  const segments: MathSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) segments.push({ text: text.slice(cursor, index), math: false });
    const formula = match[2] ?? match[3] ?? match[4] ?? match[5];
    // '$20 and $30' is a price range, not a mathematical expression.
    const money = match[5] !== undefined && /^\d[\d.,]*\s+(?:and|to|y|a|pesos|dollars)\s*$/i.test(formula || '');
    segments.push(formula === undefined || money
      ? { text: match[0], math: false }
      : { text: normalizeMath(formula), math: true, display: match[2] !== undefined || match[3] !== undefined });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), math: false });
  return segments;
}

/** AI sometimes double-escapes commands; preserve genuine matrix/aligned row separators. */
export function normalizeMath(formula: string): string {
  return formula.trim().replace(/\\{2,}(?=[A-Za-z])/g, '\\');
}

/** Normalize only at presentation time: saved lessons, answers and snapshots remain untouched. */
export function normalizeLessonMarkdown(text: string): string {
  return mathSegments(text).map(segment => {
    if (!segment.math) return segment.text;
    return segment.display ? `\n\n$$\n${segment.text}\n$$\n\n` : `$${segment.text}$`;
  }).join('');
}