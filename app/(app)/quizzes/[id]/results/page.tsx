import type { Metadata } from "next";
import { ResultsView } from "@/components/quiz/results-view";
import { getQuiz, getQuizResults } from "@/lib/data";

export const metadata: Metadata = { title: "Rezultatet" };

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [quiz, history] = await Promise.all([getQuiz(id), getQuizResults(id)]);

  return <ResultsView quizId={quiz.id} title={quiz.title} history={history} />;
}
