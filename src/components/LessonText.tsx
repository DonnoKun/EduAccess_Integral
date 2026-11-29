import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { normalizeLessonMarkdown } from '@/lib/lessonMath';
import 'katex/dist/katex.min.css';

const components: Components = {
  p: ({ children }) => <p className="lesson-text break-words">{children}</p>,
  h1: ({ children }) => <h3 className="font-semibold break-words">{children}</h3>,
  h2: ({ children }) => <h3 className="font-semibold break-words">{children}</h3>,
  h3: ({ children }) => <h3 className="font-semibold break-words">{children}</h3>,
  h4: ({ children }) => <h4 className="font-semibold break-words">{children}</h4>,
  ul: ({ children }) => <ul className="list-disc space-y-2 pl-6">{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="list-decimal space-y-2 pl-6">{children}</ol>,
  li: ({ children }) => <li className="lesson-text break-words">{children}</li>,
  table: ({ children }) => <div className="lesson-table" tabIndex={0}><table>{children}</table></div>,
  a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer" className="underline text-primary">{children}</a>,
  pre: ({ children }) => <pre className="overflow-x-auto max-w-full rounded border bg-muted p-3">{children}</pre>,
  blockquote: ({ children }) => <blockquote className="border-l-2 border-primary pl-4">{children}</blockquote>,
  // Lesson images are rendered through CourseImage, not untrusted Markdown URLs.
  img: ({ alt }) => <span>{alt}</span>,
};

function FormattedText({ text, inline = false }: { text: string; inline?: boolean }) {
  return <Markdown skipHtml remarkPlugins={[remarkGfm, remarkMath]}
    rehypePlugins={[[rehypeKatex, { strict: 'ignore', trust: false, output: 'htmlAndMathml', maxExpand: 1000 }]]}
    components={inline ? { ...components, p: ({ children }) => <>{children}</>, h1: ({ children }) => <strong>{children}</strong>, h2: ({ children }) => <strong>{children}</strong>, h3: ({ children }) => <strong>{children}</strong> } : components}>
    {normalizeLessonMarkdown(text)}
  </Markdown>;
}

/** Same math-aware formatting for headings, key points, hints and questions. */
export function InlineText({ text }: { text?: string }) {
  return <span className="lesson-rich-text"><FormattedText text={text || ''} inline /></span>;
}

/** Shared renderer for all existing/future subjects and grades; no regeneration needed. */
export default function LessonText({ text, className = '' }: { text: string; className?: string }) {
  return <div className={`lesson-rich-text space-y-3 min-w-0 ${className}`}><FormattedText text={text} /></div>;
}
