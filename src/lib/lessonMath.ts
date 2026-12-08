export type MathSegment = { text: string; math: boolean; display?: boolean; code?: boolean };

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
      ? { text: match[0], math: false, code: formula === undefined }
      : { text: normalizeMath(formula), math: true, display: match[2] !== undefined || match[3] !== undefined });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), math: false });
  return segments;
}

/** AI sometimes double-escapes commands or loses them to JSON escapes (\f, \t, \b, \r); preserve genuine matrix row separators. */
export function normalizeMath(formula: string): string {
  return formula
    .replace(/\f/g, '\\f').replace(/\x08/g, '\\b').replace(/\r(?=[a-z])/g, '\\r').replace(/\t(?=[a-z])/g, '\\t')
    .replace(/\n(?=(?:u|eq|abla|ot|i|eg)\b)/g, '\\n')
    .replace(/\\{2,}(?=[A-Za-z])/g, '\\').trim();
}

const GREEK = 'alpha|beta|gamma|delta|epsilon|theta|lambda|mu|sigma|rho|omega|phi|pi|tau';
const COMMANDS = `${GREEK}|Gamma|Delta|Theta|Lambda|Sigma|Omega|Phi|Pi|frac|sqrt|times|cdot|div|pm|leq|geq|neq|approx|to|rightarrow|leftarrow|Rightarrow|infty|sum|int|prod|partial|nabla|mathrm|mathbb|mathcal|mathbf|text|star|in|subset|cup|cap|forall|exists|hbar|ell|vec|bar|hat|overline|log|ln|sin|cos|tan|lim`;
const SUB = String.raw`_(?:\{[^{}\n]{1,20}\}|(?:\d{1,3}|[A-Za-z][A-Za-z0-9]{0,5})(?:,[A-Za-z0-9](?![\w^_]))*)`;
const SUP = String.raw`\^(?:\{[^{}\n]{1,20}\}|\([^()\s]{1,12}\)|[-+]?[A-Za-z0-9]{1,4})`;
const OPERAND = String.raw`(?:\d+(?:[.,]\d+)?[A-Za-z]{0,3}|[A-Za-z])`;
const unbrace = (value: string) => value.startsWith('{') && value.endsWith('}') ? value.slice(1, -1) : value;
const scripts = (value: string) => value.replace(/([_^])(\{[^{}\n]*\}|\([^()\s]*\)|[-+]?[A-Za-z0-9]+(?:,[A-Za-z0-9])*)/g, (_all, mark: string, raw: string) => {
  const inner = unbrace(raw);
  return `${mark}{${mark === '_' && /^[A-Za-z]{2,}$/.test(inner) ? `\\text{${inner}}` : inner}}`;
});

/**
 * Older lessons were generated as "plain text" (F_d = 0.5 * rho * v^2). Turn that notation into real
 * formulas when displaying or narrating; stored lessons, answers and snapshots are never rewritten.
 */
export function repairPlainNotation(prose: string): string {
  return prose.split(/(https?:\/\/\S+)/).map((part, i) => i % 2 ? part : repairPart(part)).join('');
}

function repairPart(input: string): string {
  let text = input.replace(/\\n(?![a-z])/g, '\n').replace(/\\t(?![a-z])/g, ' ')
    .replace(/(?<=[^\s*])[ \t]\*[ \t](?=[\w(\\])/g, ' × ');
  // A spelled Greek letter used next to an operator is a symbol everywhere in that passage.
  const symbols = new Set<string>();
  for (const m of text.matchAll(new RegExp(String.raw`(?<=[=+*×/^]\s?)\b(${GREEK})\b(?!-)|\b(${GREEK})\b(?=\s?[=*×^/+])`, 'g'))) symbols.add(m[1] || m[2]);
  const greekWords = symbols.size ? String.raw`|(?<![\w\\-])(?<word>${[...symbols].join('|')})(?![\w-])` : '';
  const token = new RegExp([
    String.raw`(?<sci>\d[\d.,]*)\s*[x×]\s*10\^\(?(?<exp>-?\d{1,3})\)?`,
    String.raw`\bsqrt\((?<root>[^()\n]{1,30})\)`,
    String.raw`(?<![\w\\])(?<greek>${GREEK})(?<digit>\d{1,2})\b`,
    String.raw`(?<cmd>\\(?:${COMMANDS})(?![A-Za-z])(?:\{[^{}\n]*\})*(?:${SUB}|${SUP}){0,2})`,
    String.raw`(?<paren>\([^()\n$]{1,40}\))(?<pscript>${SUP})(?![\w^_])`,
    String.raw`(?<![\w\\$^_{}])(?<chem>(?:[A-Z][a-z]?(?:_\{?\d{1,2}\}?)?){1,8})(?![\w^_{])`,
    String.raw`(?<![\w\\$^_{}])(?<base>[A-Za-z]{1,3}|\d+(?:[.,]\d+)?)(?<script>(?:${SUB}|${SUP}){1,2})(?![\w^_])`,
  ].join('|') + greekWords, 'g');
  text = text.replace(token, (...args) => {
    const all = args[0] as string;
    const g = args[args.length - 1] as Record<string, string | undefined>;
    if (g.sci) return `$${g.sci.replace(',', '{,}')} \\times 10^{${g.exp}}$`;
    if (g.root) return `$\\sqrt{${g.root}}$`;
    if (g.greek) return `$\\${g.greek}_{${g.digit}}$`;
    if (g.cmd) return `$${scripts(g.cmd)}$`;
    if (g.word) return `$\\${g.word}$`;
    if (g.paren) return `$${g.paren}${scripts(g.pscript || '')}$`;
    if (g.chem) {
      if (!g.chem.includes('_')) return all;
      const body = g.chem.replace(/_\{?(\d{1,2})\}?/g, '_{$1}');
      return (g.chem.match(/[A-Z]/g) || []).length > 1 ? `$\\mathrm{${body}}$` : `$${body}$`;
    }
    return `$${g.base}${scripts(g.script || '')}$`;
  });
  // Join the pieces of one equation so it is typeset (and read aloud) as a whole.
  const times = (gap: string) => gap.replace(/×/g, '\\times ');
  const merge = /\$([^$\n]+)\$([ \d.=+\-×/()]{1,14})\$([^$\n]+)\$/;
  const forward = new RegExp(String.raw`\$([^$\n]+)\$( ?[=+×/] ?)(${OPERAND})(?![\w$(])`);
  const backward = new RegExp(String.raw`(?<![\w$).,])(${OPERAND})( ?[=+×/] ?)\$([^$\n]+)\$`);
  for (let previous = ''; previous !== text;) {
    previous = text;
    text = text.replace(merge, (_all, a: string, gap: string, b: string) => `$${a}${times(gap)}${b}$`)
      .replace(forward, (_all, a: string, gap: string, b: string) => `$${a}${times(gap)}${b}$`)
      .replace(backward, (_all, a: string, gap: string, b: string) => `$${a}${times(gap)}${b}$`);
  }
  return text;
}

/** Normalize only at presentation time: saved lessons, answers and snapshots remain untouched. */
export function normalizeLessonMarkdown(text: string): string {
  return mathSegments(text).map(segment => {
    if (segment.code) return segment.text;
    if (!segment.math) return repairPlainNotation(segment.text);
    return segment.display ? `\n\n$$\n${segment.text}\n$$\n\n` : `$${segment.text}$`;
  }).join('');
}

const SPOKEN: Record<'es' | 'en', Record<string, string>> = {
  es: { over: 'sobre', root: 'raíz cuadrada de', squared: 'al cuadrado', cubed: 'al cubo', power: 'elevado a', sub: 'sub', times: 'por', div: 'entre', pm: 'más menos', leq: 'menor o igual que', geq: 'mayor o igual que', neq: 'distinto de', approx: 'aproximadamente', to: 'hacia', infty: 'infinito', int: 'integral de', sum: 'suma de', prod: 'producto de', partial: 'parcial', nabla: 'nabla', in: 'en', equals: 'igual a', plus: 'más', minus: 'menos', lt: 'menor que', gt: 'mayor que', alpha: 'alfa', epsilon: 'épsilon', phi: 'fi' },
  en: { over: 'over', root: 'the square root of', squared: 'squared', cubed: 'cubed', power: 'to the power of', sub: 'sub', times: 'times', div: 'divided by', pm: 'plus or minus', leq: 'less than or equal to', geq: 'greater than or equal to', neq: 'not equal to', approx: 'approximately', to: 'to', infty: 'infinity', int: 'the integral of', sum: 'the sum of', prod: 'the product of', partial: 'partial', nabla: 'nabla', in: 'in', equals: 'equals', plus: 'plus', minus: 'minus', lt: 'less than', gt: 'greater than' },
};

/** Words a screen voice can pronounce, instead of reading backslashes and braces aloud. */
export function speakMath(formula: string, lang: string): string {
  const w = SPOKEN[lang.startsWith('en') ? 'en' : 'es'];
  let s = formula.replace(/\\(?:left|right|displaystyle|quad|qquad|,|;|!|:)(?![A-Za-z])/g, ' ').replace(/\\\\/g, '; ').replace(/&/g, ' ')
    .replace(/\\(?:begin|end)\{[^}]*\}/g, ' ');
  for (let previous = ''; previous !== s;) {
    previous = s;
    s = s.replace(/\\(?:text|mathrm|mathbb|mathcal|mathbf|vec|bar|hat|overline)\{([^{}]*)\}/g, '$1')
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, ` $1 ${w.over} $2 `)
      .replace(/\\sqrt\{([^{}]*)\}/g, ` ${w.root} $1 `)
      .replace(/\^\{?2\}?(?![\w}])/g, ` ${w.squared} `).replace(/\^\{?3\}?(?![\w}])/g, ` ${w.cubed} `)
      .replace(/\^(?:\{([^{}]*)\}|(\w))/g, (_a, x, y) => ` ${w.power} ${x ?? y} `)
      .replace(/_(?:\{([^{}]*)\}|(\w))/g, (_a, x, y) => ` ${w.sub} ${x ?? y} `);
  }
  return s.replace(/\\(?:times|cdot|star)(?![A-Za-z])|[×*·]/g, ` ${w.times} `).replace(/\\div(?![A-Za-z])|÷/g, ` ${w.div} `)
    .replace(/\\pm(?![A-Za-z])|±/g, ` ${w.pm} `).replace(/\\leq?(?![A-Za-z])|≤|<=/g, ` ${w.leq} `).replace(/\\geq?(?![A-Za-z])|≥|>=/g, ` ${w.geq} `)
    .replace(/\\neq?(?![A-Za-z])|≠/g, ` ${w.neq} `).replace(/\\approx(?![A-Za-z])|≈/g, ` ${w.approx} `)
    .replace(/\\(?:to|rightarrow|Rightarrow)(?![A-Za-z])|→/g, ` ${w.to} `)
    .replace(/\\(infty|int|sum|prod|partial|nabla|in)(?![A-Za-z])/g, (_a, k: string) => ` ${w[k]} `)
    .replace(/\\([A-Za-z]+)/g, (_a, k: string) => ` ${w[k] || k} `)
    .replace(/=/g, ` ${w.equals} `).replace(/\+/g, ` ${w.plus} `).replace(/(?<=[\w)\s])-(?=[\s\w(])|^-/g, ` ${w.minus} `)
    .replace(/</g, ` ${w.lt} `).replace(/>/g, ` ${w.gt} `).replace(/(?<=[\w)])\s*\/\s*(?=[\w(])/g, ` ${w.over} `)
    .replace(/[{}\\$]/g, ' ').replace(/\s{2,}/g, ' ').trim();
}
