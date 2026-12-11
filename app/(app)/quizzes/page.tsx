import type { Metadata } from "next";
import { FileUp, PlusCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QuizList } from "@/components/quiz/quiz-list";
import { getQuizSummaries } from "@/lib/data";

export const metadata: Metadata = { title: "My quizzes" };

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const [{ saved }, quizzes] = await Promise.all([searchParams, getQuizSummaries()]);
  const savedQuiz = saved ? quizzes.find((q) => q.id === saved) : undefined;

  return (
    <>
      <PageHeader
        title="My quizzes"
        description={`${quizzes.length} ${quizzes.length === 1 ? "quiz" : "quizzes"}`}
        actions={
          <>
            <LinkButton href="/quizzes/import" variant="secondary">
              <FileUp className="h-4 w-4" aria-hidden /> Import quiz
            </LinkButton>
            <LinkButton href="/quizzes/create">
              <PlusCircle className="h-4 w-4" aria-hidden /> Create quiz
            </LinkButton>
          </>
        }
      />
      {savedQuiz && (
        <Alert tone="success" className="mb-4">
          “{savedQuiz.title}” was saved with {savedQuiz.question_count}{" "}
          {savedQuiz.question_count === 1 ? "question" : "questions"}.
        </Alert>
      )}
      <QuizList quizzes={quizzes} />
    </>
  );
}
