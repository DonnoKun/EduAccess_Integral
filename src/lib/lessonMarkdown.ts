import { mathSegments } from './lessonMath';

/** Strip prose formatting without deleting mathematical operators or subscripts. */
export function stripMarkdown(text: string): string {
  return mathSegments(text).map(segment => segment.math ? segment.text : segment.text
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\*+/g, '')).join('');
}
