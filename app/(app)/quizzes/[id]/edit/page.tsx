import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { QuizEditor } from "@/components/quiz/quiz-editor";
import { getQuizWithQuestions } from "@/lib/data";
import { rowsToDraft } from "@/lib/quiz";

export const metadata: Metadata = { title: "Edit quiz" };

export default async function EditQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { quiz, questions } = await getQuizWithQuestions(id);

  return (
    <>
      <PageHeader title="Edit quiz" description={quiz.title} />
      <QuizEditor initial={rowsToDraft(quiz, questions)} quizId={quiz.id} saveLabel="Save changes" />
    </>
  );
}
