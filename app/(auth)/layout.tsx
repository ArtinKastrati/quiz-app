import { FileUp, Radio, Trophy } from "lucide-react";
import { Brand } from "@/components/brand";

const FEATURES = [
  { icon: FileUp, title: "Import in seconds", text: "Bring quizzes in from JSON, CSV or Excel and fix them in a live preview." },
  { icon: Radio, title: "Host live games", text: "Players join with a 6-digit code — no accounts, no downloads." },
  { icon: Trophy, title: "Reward speed", text: "Fast correct answers earn more points, with streak bonuses and a podium." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-[#0f1020] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              "radial-gradient(60% 50% at 20% 10%, rgb(99 102 241 / 0.45), transparent 70%), radial-gradient(50% 40% at 90% 90%, rgb(139 92 246 / 0.35), transparent 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.05] [mask-image:radial-gradient(70%_60%_at_30%_30%,black,transparent)]"
          style={{
            backgroundImage: "linear-gradient(rgb(255 255 255) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div className="relative">
          <Brand href="/login" light />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">Create, import and host quizzes your class will love.</h2>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-5 w-5 text-indigo-200" aria-hidden />
                </span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/65">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/45">© {new Date().getFullYear()} QuizDesk</p>
      </aside>

      {/* Form */}
      <main className="flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="mb-10 lg:hidden">
          <Brand href="/login" />
        </div>
        <div className="w-full max-w-[380px]">{children}</div>
      </main>
    </div>
  );
}
