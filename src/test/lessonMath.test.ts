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
  it('keeps operators and subscripts when cleaning prose for audio', () => {
    expect(stripMarkdown(String.raw`**Multiplica** $x*y_i$ y $\\alpha$`)).toBe(String.raw`Multiplica x*y_i y \alpha`);
  });
});