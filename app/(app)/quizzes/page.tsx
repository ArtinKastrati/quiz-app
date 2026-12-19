import type { Metadata } from "next";
import Link from "next/link";
import { FileUp, PlusCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QuizList } from "@/components/quiz/quiz-list";
import { getQuizSummaries } from "@/lib/data";

export const metadata: Metadata = { title: "Kuizet e mia" };

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ saved?: string; publish?: string }> }) {
  const [{ saved, publish }, quizzes] = await Promise.all([searchParams, getQuizSummaries()]);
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
          {!savedQuiz.publication?.active && !savedQuiz.copied_from && (
            <>
              {" "}
              <Link href={`/quizzes?publish=${savedQuiz.id}`} className="font-bold underline">
                Ndaje me mësuesit e tjerë
              </Link>
            </>
          )}
        </Alert>
      )}
      <QuizList quizzes={quizzes} publishId={publish} />
    </>
  );
}
