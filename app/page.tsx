import Link from "next/link";
import { BarChart3, CalendarClock, FileUp, Maximize, PenLine, Radio, Smartphone, Trophy } from "lucide-react";
import { Brand } from "@/components/brand";
import { FloatingShapes, GrapeBackdrop } from "@/components/decor";
import { FestiveGreeting } from "@/components/festive/greeting";
import { JoinCodeCard } from "@/components/live/join-code-card";
import { buttonClasses } from "@/components/ui/button";
import { ANSWER_STYLES, AnswerIcon } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { getCurrentUser } from "@/lib/supabase/server";

const STEPS = [
  { icon: PenLine, title: "Krijo", text: "Shkruaj pyetjet në redaktuesin me karta, ose importo nga Excel, CSV apo JSON." },
  { icon: Radio, title: "Luaj live", text: "Hape lojën në projektor. Nxënësit hyjnë me kod ose duke skanuar kodin QR." },
  { icon: Trophy, title: "Fito", text: "Përgjigja më e shpejtë merr deri në 1000 pikë, 2000 me pikë të dyfishta. Podiumi pret fituesit." },
];

const FEATURES = [
  { icon: Smartphone, color: "bg-[#ff6145]", title: "Pa llogari për nxënësit", text: "Mjafton kodi me 6 shifra dhe një emër." },
  { icon: CalendarClock, color: "bg-[#0fae9e]", title: "Sfida për shtëpi", text: "Cakto një kuiz me afat dhe secili luan me ritmin e vet." },
  { icon: Maximize, color: "bg-[#7432ee]", title: "Gati për klasën", text: "Ekran i plotë, tinguj, muzikë dhe kontroll me tastierë." },
  { icon: FileUp, color: "bg-[#ffbf1f]", title: "Importo me një klik", text: "Sill pyetjet nga Excel, CSV ose JSON dhe rregulloji menjëherë." },
  { icon: BarChart3, color: "bg-[#1f95f0]", title: "Raporte të qarta", text: "Shiko rezultatet për çdo nxënës e pyetje dhe eksportoji në Excel." },
  { icon: Trophy, color: "bg-[#e8479d]", title: "Kafshë që vishen", text: "Kapele, syze e shalle. Tre përgjigje radhazi fitojnë një send të rrallë." },
];

const SAMPLE = ["Tirana", "Durrësi", "Shkodra", "Vlora"];

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen overflow-x-hidden bg-bg">
      {/* ---------------- Hero ---------------- */}
      <div className="relative overflow-hidden text-white">
        <GrapeBackdrop scene />
        <FloatingShapes />
        <header className="relative mx-auto flex h-20 max-w-6xl festive:h-24 festive:pt-4 items-center justify-between px-4 sm:px-6">
          <Brand href="/" light />
          <nav className="flex items-center gap-2">
            {user ? (
              <Link href="/dashboard" className={buttonClasses("accent", "md")}>
                Hap panelin
              </Link>
            ) : (
              <>
                <Link href="/login" className="inline-flex h-10 items-center rounded-xl px-3 font-display font-semibold text-white/85 hover:text-white">
                  Hyr
                </Link>
                <Link href="/register" className={buttonClasses("accent", "md")}>
                  Regjistrohu falas
                </Link>
              </>
            )}
          </nav>
        </header>

        <section className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-4 pb-24 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:pb-32 lg:pt-16">
          <div>
            <p className="inline-flex -rotate-2 items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 font-display text-[15px] font-semibold text-lime-300 ring-2 ring-white/15">
              <FestiveGreeting fallback="Kuize live për klasën" />
            </p>
            <h1 className="mt-6 text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
              Mësimi
              <br />
              bëhet <span className="relative inline-block text-lime-300">
                lojë
                <svg viewBox="0 0 120 14" className="absolute -bottom-2 left-0 w-full" aria-hidden>
                  <path d="M3 9c20-6 40-6 58-2s38 4 56-3" fill="none" stroke="#ff6145" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
              .
            </h1>
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-white/75 sm:text-xl">
              Krijo një kuiz për pak minuta, nxirre në ekranin e madh dhe lëre klasën të luajë nga telefonat. Nxënësit nuk kanë nevojë për llogari.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={user ? "/quizzes/create" : "/register"} className={buttonClasses("accent", "lg")}>
                {user ? "Krijo një kuiz" : "Fillo falas"}
              </Link>
              <Link
                href={user ? "/dashboard" : "/login"}
                className="inline-flex h-12 items-center rounded-2xl border-2 border-white/25 px-6 font-display text-[17px] font-semibold text-white hover:bg-white/10"
              >
                {user ? "Paneli im" : "Kam llogari"}
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md lg:mx-0">
            <JoinCodeCard />
          </div>
        </section>

        {/* wavy edge */}
        <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="relative block h-10 w-full text-bg sm:h-14" aria-hidden>
          <path d="M0 40c160 22 320 22 480 0s320-22 480 0 320 22 480 0v20H0z" fill="currentColor" />
        </svg>
      </div>

      <main>
        {/* ---------------- How it works ---------------- */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-bold text-fg">Tre hapa deri te podiumi</h2>
              <ol className="mt-8 space-y-5">
                {STEPS.map(({ icon: Icon, title, text }, i) => (
                  <li key={title} className="flex gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 font-display text-xl font-bold text-white shadow-[0_4px_0_0_var(--color-indigo-800)]">
                      {i + 1}
                    </span>
                    <div>
                      <p className="flex items-center gap-2 font-display text-xl font-semibold text-fg">
                        <Icon className="h-5 w-5 text-indigo-600" aria-hidden /> {title}
                      </p>
                      <p className="mt-1 text-[16px] leading-relaxed text-muted">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Mini preview of a question */}
            <div className="-rotate-1 rounded-[28px] border-2 border-border bg-surface p-5 shadow-raised">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-surface-2 px-3 py-1 text-[13px] font-extrabold text-muted">Pyetja 3 nga 10</span>
                <span className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-indigo-500 font-display text-lg font-bold text-fg">
                  12
                </span>
              </div>
              <p className="mt-4 text-center font-display text-2xl font-semibold text-fg">Cili është kryeqyteti i Shqipërisë?</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {SAMPLE.map((answer, i) => (
                  <div
                    key={answer}
                    className={cn("flex items-center gap-2.5 rounded-2xl px-3 py-4 font-display text-lg font-semibold", ANSWER_STYLES[i].tile, ANSWER_STYLES[i].text)}
                  >
                    <AnswerIcon index={i} className="h-9 w-9" />
                    {answer}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Features ---------------- */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <h2 className="text-center text-4xl font-bold text-fg">Gjithçka për një orë mësimi që s&apos;harrohet</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, color, title, text }, i) => (
              <div key={title} className={cn("rounded-3xl border-2 border-border bg-surface p-6 shadow-card", i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]")}>
                <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl text-white", color)}>
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <h3 className="mt-4 text-xl font-semibold text-fg">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------- CTA ---------------- */}
        <section className="px-4 pb-24 sm:px-6">
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[36px] px-6 py-14 text-center text-white sm:px-12">
            <GrapeBackdrop />
            <FloatingShapes faint />
            <h2 className="relative text-4xl font-bold sm:text-5xl">Gati për lojën e parë?</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-lg text-white/75">Krijo llogarinë falas dhe nis kuizin e parë sot.</p>
            <Link href={user ? "/quizzes/create" : "/register"} className={buttonClasses("accent", "lg", "relative mt-8")}>
              {user ? "Krijo një kuiz" : "Fillo tani"}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-muted sm:flex-row sm:px-6">
          <Brand href="/" />
          <div className="flex gap-6 font-bold">
            <Link href="/join" className="hover:text-fg">
              Hyr në lojë
            </Link>
            <Link href="/login" className="hover:text-fg">
              Hyr si mësues
            </Link>
          </div>
          <p className="text-[14px]">© {new Date().getFullYear()} Quizzo</p>
        </div>
      </footer>
    </div>
  );
}
