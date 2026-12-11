import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileUp, HelpCircle, Library, PlusCircle, Trophy } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { QuizList } from "@/components/quiz/quiz-list";
import { getAttemptCount, getQuizSummaries } from "@/lib/data";
import { formatDate } from "@/lib/quiz";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [quizzes, attempts] = await Promise.all([getQuizSummaries(), getAttemptCount()]);
  const totalQuestions = quizzes.reduce((sum, q) => sum + q.question_count, 0);
  const recent = quizzes.slice(0, 5);

  const stats = [
    { label: "Total quizzes", value: quizzes.length, icon: Library },
    { label: "Total questions", value: totalQuestions, icon: HelpCircle },
    { label: "Quiz attempts", value: attempts, icon: Trophy },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="An overview of your quizzes."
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

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="flex items-center gap-4 p-5">
            <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <Icon className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <p className="text-sm text-muted">{label}</p>
              <p className="text-2xl font-semibold tabular-nums">{value}</p>
            </div>
          </Card>
        ))}
      </div>

      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Recently created</h2>
          <Card className="divide-y divide-border">
            {recent.map((quiz) => (
              <Link
                key={quiz.id}
                href={`/quizzes/${quiz.id}/play`}
                className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{quiz.title}</p>
                  <p className="text-xs text-muted">
                    {quiz.question_count} {quiz.question_count === 1 ? "question" : "questions"} · {formatDate(quiz.created_at)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
              </Link>
            ))}
          </Card>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">All quizzes</h2>
        <QuizList quizzes={quizzes} />
      </section>
    </>
  );
}
