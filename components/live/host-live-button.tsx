"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarClock, GraduationCap, Radio, Shuffle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { ClassRow } from "@/lib/gradebook";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

type Mode = "live" | "challenge";

/** "yyyy-MM-ddTHH:mm" in local time, for <input type="datetime-local">. */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Opens a dialog to host a quiz live, or assign it as a self-paced challenge. */
export function HostLiveButton({
  quizId,
  prepare,
  disabled,
  size = "sm",
  variant = "secondary",
}: {
  quizId: string;
  /** Runs before the game is made and returns the quiz to play (a library copy). */
  prepare?: () => Promise<string>;
  disabled?: boolean;
  size?: "sm" | "md";
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>("live");
  const [deadline, setDeadline] = useState("");
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleAnswers, setShuffleAnswers] = useState(false);
  const [test, setTest] = useState(false);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [classId, setClassId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function openDialog() {
    setDeadline(toLocalInput(new Date(Date.now() + 7 * 24 * 3600 * 1000)));
    setFormError(null);
    setOpen(true);
    // Without migration 0016 there are no classes to choose from.
    createClient()
      .from("classes")
      .select("id, name")
      .order("name")
      .then(({ data }) => setClasses(data ?? []));
  }

  async function start() {
    setFormError(null);
    let endsAt: string | null = null;
    if (mode === "challenge") {
      const d = new Date(deadline);
      if (!deadline || Number.isNaN(d.getTime())) return setFormError("Zgjidh një afat.");
      if (d.getTime() < Date.now() + 5 * 60 * 1000) return setFormError("Afati duhet të jetë të paktën 5 minuta nga tani.");
      endsAt = d.toISOString();
    }
    setLoading(true);
    try {
      const playId = prepare ? await prepare() : quizId;
      const { data, error } = await createClient().rpc("host_create_game", {
        p_quiz_id: playId,
        p_time_limit: 20,
        p_mode: mode,
        p_ends_at: endsAt,
        p_shuffle_questions: shuffleQuestions,
        p_shuffle_answers: shuffleAnswers,
      });
      if (error) throw error;
      for (const step of [
        test && (() => createClient().rpc("host_set_test_mode", { p_game_id: data as string, p_enabled: true })),
        classId && (() => createClient().rpc("host_set_class", { p_game_id: data as string, p_class_id: classId })),
      ]) {
        if (!step) continue;
        const { error: stepError } = await step();
        if (stepError) {
          // Better no game than one that isn't what the teacher asked for.
          await createClient().rpc("host_delete_game", { p_game_id: data as string });
          throw stepError;
        }
      }
      router.push(`/live/host/${data as string}`);
    } catch (e) {
      setLoading(false);
      const message = friendlyError(e, "Loja nuk filloi. Provo përsëri.");
      setFormError(message);
    }
  }

  const modeCard = (value: Mode, icon: React.ReactNode, title: string, text: string) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      aria-pressed={mode === value}
      className={cn(
        "flex flex-1 flex-col items-start gap-1 rounded-2xl border-2 p-4 text-left transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20",
        mode === value ? "border-indigo-500 bg-indigo-50 ring-4 ring-indigo-500/10 dark:bg-indigo-950/40" : "border-border hover:border-border-strong",
      )}
    >
      <span className={cn("flex items-center gap-2 font-display text-lg font-semibold", mode === value && "text-indigo-700 dark:text-indigo-300")}>
        {icon} {title}
      </span>
      <span className="text-[13px] text-muted">{text}</span>
    </button>
  );

  const check = (checked: boolean, set: (v: boolean) => void, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} className="h-4 w-4 rounded accent-indigo-600" />
      {label}
    </label>
  );

  return (
    <>
      <Button variant={variant} size={size} onClick={openDialog} disabled={disabled}>
        <Radio className="h-3.5 w-3.5" aria-hidden /> Nis lojën
      </Button>
      <dialog
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          if (!loading) setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === ref.current && !loading) setOpen(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border-2 border-border bg-surface p-0 text-fg shadow-raised backdrop:bg-indigo-950/50 backdrop:backdrop-blur-sm"
      >
        {open && (
          <div className="p-6">
            <h2 className="text-2xl font-bold">Si do ta luani?</h2>
            <p className="mt-1 text-muted">Nxënësit hyjnë me kod nga pajisja e tyre. Pa llogari.</p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              {modeCard("live", <Radio className="h-4 w-4" aria-hidden />, "Lojë live", "Të gjithë luajnë njëkohësisht, me pyetjet në ekranin tënd.")}
              {modeCard(
                "challenge",
                <CalendarClock className="h-4 w-4" aria-hidden />,
                "Sfidë me afat",
                "Secili luan me ritmin e vet deri në afat. Ideale për detyrë shtëpie.",
              )}
            </div>

            {mode === "challenge" && (
              <div className="mt-5 space-y-3">
                <label className="block">
                  <span className="mb-1.5 block text-[14px] font-bold">Afati</span>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="h-11 w-full rounded-xl border-2 border-border bg-surface px-3 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                  />
                </label>
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[13px] font-medium">
                    <Shuffle className="h-3.5 w-3.5" aria-hidden /> Renditja
                  </p>
                  {check(shuffleQuestions, setShuffleQuestions, "Përziej renditjen e pyetjeve")}
                  {check(shuffleAnswers, setShuffleAnswers, "Përziej renditjen e përgjigjeve")}
                </div>
              </div>
            )}
            {mode === "live" && (
              <p className="mt-4 text-xs text-muted">Kohën, përzierjen dhe kyçjen e lojës i ndryshon në sallën e pritjes, para fillimit.</p>
            )}

            {classes.length > 0 && (
              <label className="mt-5 block">
                <span className="mb-1.5 flex items-center gap-1.5 text-[14px] font-bold">
                  <Users className="h-4 w-4" aria-hidden /> Klasa
                </span>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="h-11 w-full rounded-xl border-2 border-border bg-surface px-3 font-bold focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Pa klasë (secili shkruan një emër)</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {classId && <span className="mt-1 block text-[13px] text-muted">Nxënësit zgjedhin emrin nga lista dhe nota shkon te libri i notave.</span>}
              </label>
            )}

            <label className={cn("mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4", test ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-border")}>
              <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-indigo-600" />
              <span>
                <span className="flex items-center gap-2 font-bold">
                  <GraduationCap className="h-4 w-4" aria-hidden /> Mënyra test
                </span>
                <span className="block text-[13px] text-muted">
                  Pa renditje dhe pa pikë për shpejtësi.
                  {mode === "challenge" && " Nxënësit i shohin rezultatet vetëm kur të mbyllet testi."}
                </span>
              </span>
            </label>

            {formError && <p className="mt-4 text-sm text-red-600 dark:text-red-400">{formError}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={loading}>
                Anulo
              </Button>
              <Button onClick={start} loading={loading}>
                {test ? "Krijo testin" : mode === "live" ? "Hap lojën" : "Krijo sfidën"}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
