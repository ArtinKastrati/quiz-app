import type { Metadata } from "next";
import { FileUp, PlusCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QuizList } from "@/components/quiz/quiz-list";
import { getQuizSummaries } from "@/lib/data";

export const metadata: Metadata = { title: "Kuizet e mia" };

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const [{ saved }, quizzes] = await Promise.all([searchParams, getQuizSummaries()]);
  const savedQuiz = saved ? quizzes.find((q) => q.id === saved) : undefined;

  return (
    <>
      <PageHeader
        title="Kuizet e mia"
        description={`${quizzes.length} ${quizzes.length === 1 ? "kuiz" : "kuize"} në bibliotekën tënde`}
        actions={
          <>
            <LinkButton href="/quizzes/import" variant="secondary">
              <FileUp className="h-4 w-4" aria-hidden /> Importo
            </LinkButton>
            <LinkButton href="/quizzes/create">
              <PlusCircle className="h-4 w-4" aria-hidden /> Krijo kuiz
            </LinkButton>
          </>
        }
      />
      {savedQuiz && (
        <Alert tone="success" className="mb-4">
          “{savedQuiz.title}” u ruajt me {savedQuiz.question_count} pyetje.
        </Alert>
      )}
      <QuizList quizzes={quizzes} />
    </>
  );
}
