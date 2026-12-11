import Link from "next/link";
import { BarChart3, FileUp, ListChecks, Maximize, Radio, Trophy } from "lucide-react";
import { Brand } from "@/components/brand";
import { JoinCodeCard } from "@/components/live/join-code-card";
import { getCurrentUser } from "@/lib/supabase/server";

const FEATURES = [
  { icon: ListChecks, title: "Build quizzes fast", text: "Multiple choice and true/false questions with a clean, simple editor." },
  { icon: FileUp, title: "Import from files", text: "Bring in JSON, CSV or Excel files and fix anything in a live preview." },
  { icon: Radio, title: "Host live games", text: "Students join on any device with a 6-digit code or by scanning a QR code." },
  { icon: Trophy, title: "Points for speed", text: "Faster correct answers score more, with streak bonuses and a podium." },
  { icon: Maximize, title: "Made for the classroom", text: "A full-screen host view designed for projectors and shared screens." },
  { icon: BarChart3, title: "Reports", text: "See every game's results per student and per question, and export to Excel." },
];

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <div className="dark relative min-h-screen overflow-x-hidden bg-[#0a0b16] text-fg" style={{ colorScheme: "dark" }}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[640px]"
        style={{
          background:
            "radial-gradient(55% 60% at 30% 0%, rgb(99 102 241 / 0.35), transparent 70%), radial-gradient(40% 50% at 90% 20%, rgb(139 92 246 / 0.22), transparent 70%)",
        }}
      />

      <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Brand href="/" />
        <nav className="flex items-center gap-2">
          {user ? (
            <Link href="/dashboard" className="inline-flex h-9 items-center rounded-lg bg-indigo-500 px-4 text-sm font-medium text-white hover:bg-indigo-400">
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-white/80 hover:text-white">
                Sign in
              </Link>
              <Link href="/register" className="inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-medium text-slate-900 hover:bg-white/90">
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="relative">
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-20 pt-12 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-xs font-medium text-indigo-200 ring-1 ring-inset ring-white/10">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live quizzes for classrooms
            </p>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl">
              Create quizzes. <br className="hidden sm:block" />
              Host them live.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/65">
              Write or import a quiz in minutes, put it on the big screen, and let your class join from their phones — no accounts needed for players.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={user ? "/dashboard" : "/register"}
                className="inline-flex h-11 items-center rounded-xl bg-indigo-500 px-5 font-semibold text-white shadow-lg shadow-indigo-950/40 hover:bg-indigo-400"
              >
                {user ? "Open dashboard" : "Create a free account"}
              </Link>
              {!user && (
                <Link href="/login" className="inline-flex h-11 items-center rounded-xl border border-white/15 bg-white/[0.04] px-5 font-semibold text-white hover:bg-white/[0.08]">
                  Sign in
                </Link>
              )}
            </div>
          </div>
          <div className="lg:pl-6">
            <JoinCodeCard />
          </div>
        </section>

        <section className="border-t border-white/[0.06] bg-white/[0.015]">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Everything you need to run a quiz</h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300 ring-1 ring-inset ring-indigo-400/20">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-semibold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/60">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-white/45 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} QuizDesk</p>
          <div className="flex gap-5">
            <Link href="/join" className="hover:text-white/80">
              Join a game
            </Link>
            <Link href="/login" className="hover:text-white/80">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
