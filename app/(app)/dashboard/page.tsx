import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, FileUp, HelpCircle, Library, PlusCircle, Radio, Trophy } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { QuizAvatar } from "@/components/quiz/quiz-avatar";
import { QuizList } from "@/components/quiz/quiz-list";
import { getAttemptCount, getQuizSummaries } from "@/lib/data";
import { formatDate } from "@/lib/quiz";

export const metadata: Metadata = { title: "Dashboard" };

const QUICK_ACTIONS = [
  { href: "/quizzes/create", icon: PlusCircle, title: "Create a quiz", text: "Write questions from scratch" },
  { href: "/quizzes/import", icon: FileUp, title: "Import a file", text: "JSON, CSV or Excel" },
  { href: "/quizzes", icon: Radio, title: "Host a live game", text: "Pick a quiz and press Host live" },
];

export default async function DashboardPage() {
  const [quizzes, attempts] = await Promise.all([getQuizSummaries(), getAttemptCount()]);
  const totalQuestions = quizzes.reduce((sum, q) => sum + q.question_count, 0);
  const recent = quizzes.slice(0, 5);
  const avg = quizzes.length ? Math.round((totalQuestions / quizzes.length) * 10) / 10 : 0;

  const stats = [
    { label: "Total quizzes", value: quizzes.length, note: "In your library", icon: Library },
    { label: "Total questions", value: totalQuestions, note: `${avg} per quiz on average`, icon: HelpCircle },
    { label: "Quiz attempts", value: attempts, note: "Solo plays recorded", icon: Trophy },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="An overview of your quiz library."
        actions={
          <>
            <LinkButton href="/quizzes/import" variant="secondary">
              <FileUp className="h-4 w-4" aria-hidden /> Import
            </LinkButton>
            <LinkButton href="/quizzes/create">
              <PlusCircle className="h-4 w-4" aria-hidden /> Create quiz
            </LinkButton>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {stats.map(({ label, value, note, icon: Icon }) => (
          <Card key={label} className="p-3.5 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-muted sm:text-[13px]">{label}</p>
              <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted ring-1 ring-inset ring-border sm:flex">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
            </div>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-3xl">{value}</p>
            <p className="mt-1 hidden text-xs text-muted sm:block">{note}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recently created"
            description="Your latest quizzes"
            action={
              quizzes.length > 0 && (
                <Link
                  href="/quizzes"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              )
            }
          />
          {recent.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">Nothing here yet. Create or import your first quiz.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((quiz) => (
                <li key={quiz.id}>
                  <Link
                    href={`/quizzes/${quiz.id}/play`}
                    className="group flex items-center gap-3.5 px-5 py-3 transition-colors last:rounded-b-xl hover:bg-surface-2/60"
                  >
                    <QuizAvatar id={quiz.id} title={quiz.title} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-fg">{quiz.title}</p>
                      <p className="text-xs text-muted">
                        {quiz.question_count} {quiz.question_count === 1 ? "question" : "questions"}
                      </p>
                    </div>
                    <span className="hidden text-xs text-muted sm:block">{formatDate(quiz.created_at)}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Quick actions" description="Jump right in" />
          <ul className="space-y-1 p-2">
            {QUICK_ACTIONS.map(({ href, icon: Icon, title, text }) => (
              <li key={title}>
                <Link href={href} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-2/70">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-900">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium text-fg">{title}</span>
                    <span className="block text-xs text-muted">{text}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">All quizzes</h2>
            <p className="mt-0.5 text-[13px] text-muted">Search, play, edit or host any quiz.</p>
          </div>
        </div>
        <QuizList quizzes={quizzes} />
      </section>
    </>
  );
}
