import type { Metadata } from "next";
import { QuizEditor } from "@/components/quiz/quiz-editor";
import { getQuizWithQuestions } from "@/lib/data";
import { rowsToDraft } from "@/lib/quiz";

export const metadata: Metadata = { title: "Ndrysho kuizin" };

export default async function EditQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { quiz, questions } = await getQuizWithQuestions(id);
  return <QuizEditor initial={rowsToDraft(quiz, questions)} quizId={quiz.id} saveLabel="Ruaj ndryshimet" autosaveKey={`edit:${quiz.id}`} />;
}
