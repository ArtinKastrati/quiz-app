"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarClock, Radio, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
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
  disabled,
  size = "sm",
  variant = "secondary",
}: {
  quizId: string;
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
  }

  async function start() {
    setFormError(null);
    let endsAt: string | null = null;
    if (mode === "challenge") {
      const d = new Date(deadline);
      if (!deadline || Number.isNaN(d.getTime())) return setFormError("Pick a deadline.");
      if (d.getTime() < Date.now() + 5 * 60 * 1000) return setFormError("The deadline must be at least 5 minutes from now.");
      endsAt = d.toISOString();
    }
    setLoading(true);
    try {
      const { data, error } = await createClient().rpc("host_create_game", {
        p_quiz_id: quizId,
        p_time_limit: 20,
        p_mode: mode,
        p_ends_at: endsAt,
        p_shuffle_questions: shuffleQuestions,
        p_shuffle_answers: shuffleAnswers,
      });
      if (error) throw error;
      router.push(`/live/host/${data as string}`);
    } catch (e) {
      setLoading(false);
      const message = friendlyError(e, "Could not start the game.");
      setFormError(message);
    }
  }

  const modeCard = (value: Mode, icon: React.ReactNode, title: string, text: string) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      aria-pressed={mode === value}
      className={cn(
        "flex flex-1 flex-col items-start gap-1 rounded-xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20",
        mode === value ? "border-indigo-500 bg-indigo-50 ring-4 ring-indigo-500/10 dark:bg-indigo-950/40" : "border-border hover:border-border-strong",
      )}
    >
      <span className={cn("flex items-center gap-2 font-semibold", mode === value && "text-indigo-700 dark:text-indigo-300")}>
        {icon} {title}
      </span>
      <span className="text-xs text-muted">{text}</span>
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
        <Radio className="h-3.5 w-3.5" aria-hidden /> Host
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
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-slate-900/40"
      >
        {open && (
          <div className="p-6">
            <h2 className="text-lg font-semibold">Host this quiz</h2>
            <p className="mt-1 text-sm text-muted">Players join with a code on their own device. No account needed.</p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              {modeCard("live", <Radio className="h-4 w-4" aria-hidden />, "Live game", "Everyone plays together, with questions on your screen.")}
              {modeCard(
                "challenge",
                <CalendarClock className="h-4 w-4" aria-hidden />,
                "Assign challenge",
                "Players go at their own pace until a deadline. Great for homework.",
              )}
            </div>

            {mode === "challenge" && (
              <div className="mt-5 space-y-3">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium">Deadline</span>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm shadow-card focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                  />
                </label>
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[13px] font-medium">
                    <Shuffle className="h-3.5 w-3.5" aria-hidden /> Order
                  </p>
                  {check(shuffleQuestions, setShuffleQuestions, "Shuffle question order")}
                  {check(shuffleAnswers, setShuffleAnswers, "Shuffle answer order")}
                </div>
              </div>
            )}
            {mode === "live" && (
              <p className="mt-4 text-xs text-muted">You can change the timer, shuffle and lock settings in the lobby before starting.</p>
            )}

            {formError && <p className="mt-4 text-sm text-red-600 dark:text-red-400">{formError}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={loading}>
                Cancel
              </Button>
              <Button onClick={start} loading={loading}>
                {mode === "live" ? "Open lobby" : "Create challenge"}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
