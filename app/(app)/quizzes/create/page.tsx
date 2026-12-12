import type { Metadata } from "next";
import { QuizEditor } from "@/components/quiz/quiz-editor";
import { emptyQuiz } from "@/lib/quiz";

export const metadata: Metadata = { title: "Krijo kuiz" };

export default function CreateQuizPage() {
  return <QuizEditor initial={emptyQuiz()} saveLabel="Ruaj kuizin" autosaveKey="new" />;
}
