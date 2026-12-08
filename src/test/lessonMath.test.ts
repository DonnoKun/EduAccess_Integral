import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { mathSegments, normalizeLessonMarkdown } from '@/lib/lessonMath';
import { stripMarkdown } from '@/lib/lessonMarkdown';

describe('mathematical lesson content', () => {
  it.each([
    String.raw`$2 + 3 = 5$`,
    String.raw`\(\frac{1}{2}+\frac{1}{4}=\frac{3}{4}\)`,
    String.raw`$x = \frac{-b\pm\sqrt{b^2-4ac}}{2a}$`,
    String.raw`\[\int_0^1 x^2\,dx=\frac{1}{3}\]`,
    String.raw`$$\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}$$`,
    String.raw`$\\mathrm{SL}(2,\\mathbb{Z})$`,
    String.raw`$$[x^i,x^j]=i\\theta^{ij},\\quad \\theta=-\\left(\\frac{1}{g+2\\pi\\alpha'B} B \\frac{1}{g-2\\pi\\alpha'B}\\right)$$`,
    String.raw`$$ (f\\star g)(x)=\\left.\\exp\\left(\\frac{i}{2}\\theta^{ij}\\partial_{y^i}\\partial_{z^j}\\right)f(y)g(z)\\right|_{y=z=x} $$`,
    String.raw`$\mathrm{H_2O}\quad v=\frac{d}{t}\quad 5\,\mathrm{m/s}$`,
    String.raw`$$\begin{aligned}x+y&=3 \\ x-y&=1\end{aligned}$$`,
  ])('parses and renders valid elementary/scientific/advanced notation: %s', input => {
    const segments = mathSegments(input).filter(s => s.math);
    expect(segments).toHaveLength(1);
    const formula = segments[0];
    if (!formula) throw new Error('Expected a formula');
    expect(() => katex.renderToString(formula.text, { throwOnError: true })).not.toThrow();
  });
  it('preserves matrix row separators while fixing escaped commands', () => {
    expect(mathSegments(String.raw`$$\\begin{pmatrix}1 & 2 \\ 3 & 4\\end{pmatrix}$$`)[0]?.text)
      .toBe(String.raw`\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}`);
  });
  it('normalizes same-line display math without changing the original data', () => {
    const original = String.raw`Texto $$\frac{1}{2}$$ final`;
    expect(normalizeLessonMarkdown(original)).toBe('Texto \n\n$$\n\\frac{1}{2}\n$$\n\n final');
    expect(original).toBe(String.raw`Texto $$\frac{1}{2}$$ final`);
  });
  it('does not reinterpret code or currency as formulas', () => {
    const input = 'Precio $20 y $30; `const x = "$x$"`\n```js\n$x$\n```';
    expect(mathSegments(input).some(s => s.math)).toBe(false);
    expect(normalizeLessonMarkdown(input)).toBe(input);
  });
  it('speaks operators and subscripts instead of symbols when cleaning prose for audio', () => {
    expect(stripMarkdown(String.raw`**Multiplica** $x*y_i$ y $\\alpha$`)).toBe('Multiplica x por y sub i y alfa ');
  });
});
import { repairPlainNotation, speakMath } from '@/lib/lessonMath';

describe('plain-text notation in stored lessons (ES/EN, simple to advanced)', () => {
  const formulas = (text: string) => mathSegments(normalizeLessonMarkdown(text)).filter(s => s.math).map(s => s.text);
  it.each([
    ['La formula es A = pi * r^2, donde r es el radio.', String.raw`A = \pi \times  r^{2}`],
    ['F_d = 0.5 * rho * v^2 * C_d * A', String.raw`F_{d} = 0.5 \times  \rho \times  v^{2} \times  C_{d} \times  A`],
    ['Y = beta0 + beta1 * X + epsilon', String.raw`Y = \beta_{0} + \beta_{1} \times  X + \epsilon`],
    ['(a+b)^2 = a^2 + 2ab + b^2', String.raw`(a+b)^{2} = a^{2} + 2ab + b^{2}`],
    ['Hodge numbers h^(1,1)', String.raw`h^{(1,1)}`],
    ['denoted M_g,n here', String.raw`M_{g,n}`],
    ['agua H_2O', String.raw`\mathrm{H_{2}O}`],
    ['c = 3 x 10^8 m/s', String.raw`c = 3 \times 10^{8}`],
    ['sqrt(16) = 4', String.raw`\sqrt{16} = 4`],
    [String.raw`i \theta^{ij} on the brane`, String.raw`\theta^{ij}`],
  ])('typesets %s', (input, expected) => {
    expect(formulas(input)).toContain(expected);
    for (const f of formulas(input)) expect(() => katex.renderToString(f, { throwOnError: true })).not.toThrow();
  });
  it('leaves ordinary words, identifiers, links and code alone', () => {
    const input = 'El ritmo theta, omega-3, beta-caroteno, answer_keywords, review_unavailable, https://es.wikipedia.org/wiki/Teorema_de_Bayes y `a_b ^ 2`. Precio $20 y $30.';
    expect(normalizeLessonMarkdown(input)).toBe(input);
  });
  it('turns literal newline escapes into paragraphs', () => {
    expect(repairPlainNotation(String.raw`vertido.\n\nEl pico`)).toBe('vertido.\n\nEl pico');
  });
  it('recovers commands damaged by JSON escapes', () => {
    expect(mathSegments('$\frac{1}{2} \times \beta$')[0]?.text).toBe(String.raw`\frac{1}{2} \times \beta`);
  });
  it('narrates formulas as words in the reading language', () => {
    expect(speakMath(String.raw`x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}`, 'es')).toBe('x igual a menos b más menos raíz cuadrada de b al cuadrado menos 4ac sobre 2a');
    expect(speakMath(String.raw`A = \pi r^{2}`, 'en')).toBe('A equals pi r squared');
    expect(stripMarkdown('La formula es A = pi * r^2. (a+b)^2 = a^2 + 2ab + b^2', 'es')).toBe('La formula es A igual a pi por r al cuadrado. (a más b) al cuadrado igual a a al cuadrado más 2ab más b al cuadrado ');
  });
});
