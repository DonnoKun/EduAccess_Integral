# Lesson presentation
- Use shared LessonText/InlineText with Markdown/GFM and untrusted KaTeX HTML/MathML for lesson prose and formulas; normalize legacy notation only for display so old snapshots, answers and progress remain unchanged.
- Keep KaTeX internal relative font sizes exempt from global profile span overrides; scale its outer expression and scroll wide equations locally to preserve legibility at 48px on mobile.
- Repair plain-text notation (F_d, v^2, rho, a * b, literal \n) in lessonMath at display and narration time, never in stored rows; narration speaks formulas as words in the reading language. New lessons are generated with $...$ LaTeX via NOTATION_RULE.
