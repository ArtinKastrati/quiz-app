import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, FileUp, HelpCircle, Library, Plus, Trophy } from "lucide-react";
import { FloatingShapes, GrapeBackdrop } from "@/components/decor";
import { FestiveGreeting } from "@/components/festive/greeting";
import { buttonClasses } from "@/components/ui/button";
import { QuizList } from "@/components/quiz/quiz-list";
import { getAttemptCount, getQuizSummaries } from "@/lib/data";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Kryefaqja" };

export default async function DashboardPage() {
  const [quizzes, attempts] = await Promise.all([getQuizSummaries(), getAttemptCount()]);
  const totalQuestions = quizzes.reduce((sum, q) => sum + q.question_count, 0);

  const stats = [
    { label: "Kuize", value: quizzes.length, icon: Library, color: "bg-[#7432ee]" },
    { label: "Pyetje", value: totalQuestions, icon: HelpCircle, color: "bg-[#ff6145]" },
    { label: "Provime vetë", value: attempts, icon: Trophy, color: "bg-[#0fae9e]" },
  ];

  return (
    <>
      {/* Welcome banner */}
      <section className="relative overflow-hidden rounded-[28px] px-6 py-8 text-white sm:px-10 sm:py-10">
        <GrapeBackdrop />
        <FloatingShapes faint />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-lg font-medium text-lime-300"><FestiveGreeting fallback="Mirë se erdhe!" /></p>
            <h1 className="mt-1 text-4xl font-bold sm:text-5xl">Çfarë do të luajmë sot?</h1>
            <p className="mt-2 max-w-md text-white/75">Krijo një kuiz të ri, ose zgjidh një nga më poshtë dhe kliko “Nis lojën”.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/quizzes/create" className={buttonClasses("accent", "lg")}>
              <Plus className="h-5 w-5" strokeWidth={3} aria-hidden /> Krijo kuiz
            </Link>
            <Link
              href="/quizzes/import"
              className="inline-flex h-12 items-center gap-2 rounded-2xl border-2 border-white/25 px-5 font-display text-[17px] font-semibold text-white hover:bg-white/10"
            >
              <FileUp className="h-5 w-5" aria-hidden /> Importo
            </Link>
          </div>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4 shadow-card">
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white", color)}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums leading-none text-fg">{value}</p>
              <p className="mt-1 text-[13px] font-bold text-muted">{label}</p>
            </div>
          </div>
        ))}
        <Link
          href="/reports"
          className="group flex items-center gap-3 rounded-2xl border-2 border-border bg-surface p-4 shadow-card transition-colors hover:border-indigo-300"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ffbf1f] text-[#2a1800]">
            <BarChart3 className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-display text-lg font-semibold leading-none text-fg group-hover:text-indigo-600">Raportet</p>
            <p className="mt-1 text-[13px] font-bold text-muted">Rezultatet e lojërave</p>
          </div>
        </Link>
      </div>

      <section className="mt-10">
        <div className="mb-4">
          <h2 className="text-2xl font-bold">Kuizet e tua</h2>
          <p className="mt-0.5 text-muted">Nis një lojë live, provoje vetë, ndryshoje ose dyfishoje.</p>
        </div>
        <QuizList quizzes={quizzes} />
      </section>
    </>
  );
}
