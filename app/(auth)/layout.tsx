import { Brand } from "@/components/brand";
import { FloatingShapes, GrapeBackdrop } from "@/components/decor";
import { ANSWER_STYLES, AnswerIcon } from "@/lib/answers";
import { cn } from "@/lib/cn";

const POINTS = ["Pyetje me foto, kohë dhe pikë të dyfishta", "Lojë live me kod, pa llogari për nxënësit", "Sfida për shtëpi dhe raporte në Excel"];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <GrapeBackdrop scene />
        <FloatingShapes faint />
        <div className="relative">
          <Brand href="/" light />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-5xl font-bold leading-[1.05]">
            Kuize që klasa <span className="text-lime-300">s&apos;do t&apos;i harrojë.</span>
          </h2>
          <ul className="mt-10 space-y-4">
            {POINTS.map((text, i) => (
              <li key={text} className="flex items-center gap-4">
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", ANSWER_STYLES[i + 1].tile, ANSWER_STYLES[i + 1].text)}>
                  <AnswerIcon index={i + 1} className="h-full w-full bg-transparent" />
                </span>
                <p className="font-display text-lg font-medium text-white/90">{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/50">© {new Date().getFullYear()} Quizzo</p>
      </aside>

      {/* Form */}
      <main className="flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="mb-10 lg:hidden">
          <Brand href="/" />
        </div>
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
