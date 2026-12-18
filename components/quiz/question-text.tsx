/**
 * A question's text. Text on several lines (usually code) keeps its line
 * breaks and indentation, and its lines start on the left even inside a
 * centered heading. One-line text renders as plain text.
 */
export function QuestionText({ text }: { text: string }) {
  if (!text.includes("\n")) return <>{text}</>;
  // A bit smaller than the surrounding heading, so code fits on screen.
  return <span className="inline-block max-w-full whitespace-pre-wrap break-words text-left align-top text-[0.75em] leading-snug">{text}</span>;
}
