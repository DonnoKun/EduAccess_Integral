import { mathSegments, normalizeLessonMarkdown, speakMath } from './lessonMath';

/** Text for narration: no formatting symbols, and formulas spoken as words in the reading language. */
export function stripMarkdown(text: string, lang = 'es'): string {
  const formulas: string[] = [];
  const en = lang.startsWith('en');
  // Formulas are set aside so list/emphasis cleanup never eats their operators.
  const prose = mathSegments(normalizeLessonMarkdown(text)).map(segment => segment.math ? `\uE000${formulas.push(speakMath(segment.text, lang)) - 1}\uE001` : segment.text).join('');
  return prose
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\*+/g, '')
    .replace(/ × /g, en ? ' times ' : ' por ').replace(/ = /g, en ? ' equals ' : ' igual a ')
    .replace(/\uE000(\d+)\uE001/g, (_all, i: string) => ` ${formulas[Number(i)]} `)
    .replace(/[ \t]{2,}/g, ' ').replace(/ ([.,;:)\]])/g, '$1').replace(/([(\[]) /g, '$1');
}
