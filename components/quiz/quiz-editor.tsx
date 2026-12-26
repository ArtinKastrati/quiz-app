"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, BarChart3, Check, CheckCheck, CircleCheck, ClipboardPaste, Copy, History, Keyboard, Library, Lightbulb, ListChecks, ListOrdered, PenLine, Plus, Redo2, Save, Settings2, Star, Timer, ToggleLeft, Trash2, Undo2, X, ChevronUp, ChevronDown } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand";
import { ImagePicker } from "./image-picker";
import { PasteQuestionsDialog } from "./paste-questions-dialog";
import { CopyQuestionsDialog } from "./copy-questions-dialog";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { ANSWER_STYLES, AnswerIcon } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { changeQuestionType, draftToPayload, emptyQuestion, formatDateTime, MAX_EXPLANATION, newKey, removeOption as withoutOption, toggleCorrect, validateDraft } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import { MAX_WRITTEN } from "@/lib/written";
import { MAX_OPTIONS, MIN_OPTIONS, QUESTION_TIME_LIMITS, type QuestionDraft, type QuestionPoints, type QuestionType, type QuizDraft } from "@/lib/types";

interface Props {
  initial: QuizDraft;
  /** Existing quiz id when editing; omitted when creating or importing. */
  quizId?: string;
  saveLabel?: string;
  /** Show validation errors immediately (used for imported quizzes). */
  validateOnMount?: boolean;
  /** Extra content above the canvas, e.g. import warnings. */
  notice?: React.ReactNode;
  onCancel?: () => void;
  /** Keep unsaved work in this browser under this key (e.g. "new" or "edit:<id>"). */
  autosaveKey?: string;
}

interface Snapshot {
  draft: QuizDraft;
  current: number;
}

interface SavedDraft {
  draft: QuizDraft;
  savedAt: string;
}

/** The draft without React keys, to tell whether two drafts differ. */
const comparable = (d: QuizDraft) => JSON.stringify({ ...d, questions: d.questions.map(({ key: _key, ...q }) => q) });

function readSavedDraft(storageKey: string): SavedDraft | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "null") as SavedDraft | null;
    const ok =
      parsed?.draft &&
      Array.isArray(parsed.draft.questions) &&
      parsed.draft.questions.length > 0 &&
      parsed.draft.questions.every((q) => Array.isArray(q?.options) && Array.isArray(q?.correct));
    return ok ? parsed : null;
  } catch {
    return null;
  }
}

const TYPE_LABEL: Record<QuestionType, string> = {
  multiple_choice: "Zgjedhje e shumëfishtë",
  true_false: "E vërtetë / E gabuar",
  short_answer: "Përgjigje me shkrim",
  ordering: "Renditje",
  poll: "Sondazh",
};

function formatSeconds(t: number) {
  if (t >= 60 && t % 60 === 0) return `${t / 60} min`;
  return `${t} sek`;
}

export function QuizEditor({ initial, quizId, saveLabel = "Ruaj kuizin", validateOnMount = false, notice, onCancel, autosaveKey }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<QuizDraft>(initial);
  const [current, setCurrent] = useState(0);
  const [showErrors, setShowErrors] = useState(validateOnMount);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [showNotice, setShowNotice] = useState(true);
  const titleRef = useRef<HTMLInputElement>(null);
  const storageKey = autosaveKey ? `quizzo-draft:${autosaveKey}` : null;
  const [restorable, setRestorable] = useState<SavedDraft | null>(null);
  const [dialog, setDialog] = useState<"paste" | "copy" | "shortcuts" | null>(null);

  // Undo / redo: snapshots of the draft before each change. Typing in the
  // same field within a moment counts as one step.
  const draftRef = useRef(draft);
  const history = useRef({ past: [] as Snapshot[], future: [] as Snapshot[], lastKey: "", lastAt: 0, burstAt: 0 });
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Offer to bring back work that was not saved last time.
  useEffect(() => {
    if (!storageKey) return;
    const saved = readSavedDraft(storageKey);
    if (saved && comparable(saved.draft) !== comparable(initial)) setRestorable(saved);
    else if (saved) localStorage.removeItem(storageKey);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Keep unsaved changes in this browser while editing.
  useEffect(() => {
    if (!storageKey || !dirty) return;
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ draft, savedAt: new Date().toISOString() } satisfies SavedDraft));
      } catch {
        // Storage full or disabled: nothing to do.
      }
    }, 600);
    return () => window.clearTimeout(id);
  }, [draft, dirty, storageKey]);

  function forgetSavedDraft() {
    if (storageKey) localStorage.removeItem(storageKey);
  }

  function restoreDraft() {
    if (!restorable) return;
    update(() => ({ ...restorable.draft, questions: restorable.draft.questions.map((q) => ({ ...q, key: newKey() })) }));
    setCurrent(0);
    setRestorable(null);
  }

  const validation = useMemo(() => validateDraft(draft), [draft]);
  const invalidCount = Object.keys(validation.questionErrors).length;
  const index = Math.min(current, draft.questions.length - 1);
  const q = draft.questions[index];
  const qErrors = showErrors ? validation.questionErrors[index] : undefined;

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // Keyboard shortcuts (see ShortcutsDialog). Read through a ref so the
  // listener always calls the latest handlers.
  const saveRef = useRef<() => void>(() => {});
  const keysRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keysRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The builder is full screen: stop the page behind it from scrolling.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  /**
   * Change the draft. `typingKey` names the text field being typed in, so a
   * burst of typing in one field becomes a single undo step.
   */
  function update(fn: (d: QuizDraft) => QuizDraft, typingKey?: string) {
    const prev = draftRef.current;
    const next = fn(prev);
    if (next === prev) return;
    const h = history.current;
    const now = Date.now();
    const sameBurst = !!typingKey && typingKey === h.lastKey && now - h.lastAt < 1200 && now - h.burstAt < 5000;
    if (!sameBurst) {
      h.past.push({ draft: prev, current: index });
      if (h.past.length > 150) h.past.shift();
      h.burstAt = now;
    }
    h.lastKey = typingKey ?? "";
    h.lastAt = now;
    h.future = [];
    draftRef.current = next;
    setDraft(next);
    setDirty(true);
    setCanUndo(true);
    setCanRedo(false);
  }

  function restoreSnapshot(snap: Snapshot) {
    draftRef.current = snap.draft;
    setDraft(snap.draft);
    setCurrent(Math.min(snap.current, snap.draft.questions.length - 1));
    setDirty(true);
    setCanUndo(history.current.past.length > 0);
    setCanRedo(history.current.future.length > 0);
  }

  function undo() {
    const h = history.current;
    const snap = h.past.pop();
    if (!snap) return;
    h.future.push({ draft: draftRef.current, current: index });
    h.lastKey = "";
    restoreSnapshot(snap);
  }

  function redo() {
    const h = history.current;
    const snap = h.future.pop();
    if (!snap) return;
    h.past.push({ draft: draftRef.current, current: index });
    h.lastKey = "";
    restoreSnapshot(snap);
  }

  function setQuestion(patch: Partial<QuestionDraft> | ((q: QuestionDraft) => QuestionDraft), typingKey?: string) {
    update(
      (d) => ({
        ...d,
        questions: d.questions.map((old, i) => (i === index ? (typeof patch === "function" ? patch(old) : { ...old, ...patch }) : old)),
      }),
      typingKey,
    );
  }

  /** Insert questions after the current one (pasted or copied from another quiz). */
  function insertQuestions(items: QuestionDraft[]) {
    if (!items.length) return;
    const at = index + 1;
    update((d) => {
      // A lone empty question (a brand-new quiz) is replaced instead of kept.
      const onlyBlank = d.questions.length === 1 && !d.questions[0].text.trim() && d.questions[0].options.every((o) => !o.trim() || d.questions[0].type === "true_false");
      if (onlyBlank) return { ...d, questions: items };
      const questions = [...d.questions];
      questions.splice(at, 0, ...items);
      return { ...d, questions };
    });
    const onlyBlank = draft.questions.length === 1 && !draft.questions[0].text.trim();
    setCurrent(onlyBlank ? 0 : at);
    setDialog(null);
  }

  function addQuestion(type: QuestionType) {
    const at = index + 1;
    update((d) => {
      const questions = [...d.questions];
      const fresh = emptyQuestion(type);
      // New questions keep the timer and points of the current one.
      fresh.timeLimit = q?.timeLimit ?? null;
      if (type !== "poll") fresh.points = q && q.type !== "poll" ? q.points : 1;
      questions.splice(at, 0, fresh);
      return { ...d, questions };
    });
    setCurrent(at);
    setAddOpen(false);
  }

  function duplicate() {
    update((d) => {
      const questions = [...d.questions];
      questions.splice(index + 1, 0, { ...q, key: newKey(), options: [...q.options], correct: [...q.correct] });
      return { ...d, questions };
    });
    setCurrent(index + 1);
  }

  function remove() {
    if (draft.questions.length === 1) return;
    update((d) => ({ ...d, questions: d.questions.filter((_, i) => i !== index) }));
    setCurrent(Math.max(0, index - 1));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= draft.questions.length || from === to) return;
    update((d) => {
      const questions = [...d.questions];
      const [item] = questions.splice(from, 1);
      questions.splice(to, 0, item);
      return { ...d, questions };
    });
    setCurrent(to);
  }

  function setOption(i: number, value: string) {
    setQuestion((old) => {
      const options = [...old.options];
      options[i] = value;
      return { ...old, options };
    }, `option:${q.key}:${i}`);
  }

  function removeOption(i: number) {
    setQuestion((old) => withoutOption(old, i));
  }

  function leave() {
    if (dirty && !window.confirm("Ke ndryshime të paruajtura. Të dalësh pa i ruajtur?")) return;
    setDirty(false);
    forgetSavedDraft();
    if (onCancel) onCancel();
    else router.back();
  }

  async function save() {
    setShowErrors(true);
    setSaveError(null);

    if (!validation.valid) {
      if (validation.quizErrors.length) {
        titleRef.current?.focus();
      } else {
        setCurrent(Number(Object.keys(validation.questionErrors)[0]));
      }
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await createClient().rpc("save_quiz", {
        p_quiz_id: quizId ?? null,
        p_title: draft.title.trim(),
        p_description: draft.description.trim(),
        p_questions: draftToPayload(draft),
      });
      if (error) throw error;
      setDirty(false);
      forgetSavedDraft();
      const id = (data as string) ?? quizId;
      router.push(`/quizzes?saved=${encodeURIComponent(id)}`);
      router.refresh();
    } catch (e) {
      setSaving(false);
      setSaveError(friendlyError(e, "Kuizi nuk u ruajt. Provo përsëri."));
    }
  }

  saveRef.current = () => {
    if (!saving) void save();
  };

  keysRef.current = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === "s") {
      e.preventDefault();
      saveRef.current();
    } else if (mod && !e.shiftKey && key === "z") {
      e.preventDefault();
      undo();
    } else if (mod && ((e.shiftKey && key === "z") || key === "y")) {
      e.preventDefault();
      redo();
    } else if (mod && key === "d") {
      e.preventDefault();
      duplicate();
    } else if (e.altKey && e.key === "ArrowUp") {
      e.preventDefault();
      move(index, index - 1);
    } else if (e.altKey && e.key === "ArrowDown") {
      e.preventDefault();
      move(index, index + 1);
    } else if (e.altKey && key === "n") {
      e.preventDefault();
      addQuestion(q.type);
    } else if (e.key === "?" && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) {
      e.preventDefault();
      setDialog("shortcuts");
    } else if (e.key === "Escape" && dialog) {
      setDialog(null);
    }
  };

  const titleMissing = showErrors && !draft.title.trim();
  const multi = q.type === "multiple_choice" && q.correct.length > 1;
  const poll = q.type === "poll";
  const written = q.type === "short_answer";
  const timeOptions = [...new Set([...QUESTION_TIME_LIMITS, ...(q.timeLimit ? [q.timeLimit] : [])])].sort((a, b) => a - b);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg">
      {/* ---------------- Top bar ---------------- */}
      <header className="flex h-16 shrink-0 items-center gap-3 border-b-2 border-border bg-surface px-3 sm:px-5">
        <button
          type="button"
          onClick={leave}
          className="rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-fg"
          aria-label="Kthehu"
          title="Kthehu"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <BrandMark className="hidden h-8 w-8 sm:block" />
        <input
          ref={titleRef}
          value={draft.title}
          onChange={(e) => update((d) => ({ ...d, title: e.target.value }), "title")}
          placeholder="Shkruaj titullin e kuizit…"
          maxLength={200}
          aria-label="Titulli i kuizit"
          className={cn(
            "h-11 min-w-0 flex-1 rounded-xl border-2 bg-surface-2 px-4 font-display text-lg font-semibold text-fg placeholder:font-medium placeholder:text-muted/70 focus:border-indigo-500 focus:bg-surface focus:outline-none sm:max-w-md",
            titleMissing ? "border-red-400" : "border-transparent hover:border-border",
          )}
        />
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center sm:flex">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              className="rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-35 disabled:hover:bg-transparent"
              aria-label="Zhbëj"
              title="Zhbëj (Ctrl+Z)"
            >
              <Undo2 className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              className="rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-35 disabled:hover:bg-transparent"
              aria-label="Ribëj"
              title="Ribëj (Ctrl+Shift+Z)"
            >
              <Redo2 className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setDialog("shortcuts")}
              className="hidden rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-fg md:block"
              aria-label="Shkurtoret e tastierës"
              title="Shkurtoret e tastierës (?)"
            >
              <Keyboard className="h-5 w-5" />
            </button>
          </div>
          {showErrors && invalidCount > 0 && (
            <span className="hidden items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[13px] font-bold text-red-700 md:inline-flex dark:bg-red-950/50 dark:text-red-300">
              <AlertTriangle className="h-4 w-4" aria-hidden /> {invalidCount} {invalidCount === 1 ? "pyetje ka" : "pyetje kanë"} gabime
            </span>
          )}
          <span className="hidden sm:block">
            <Button variant="secondary" onClick={leave} disabled={saving}>
              Anulo
            </Button>
          </span>
          <Button onClick={save} loading={saving}>
            {!saving && <Save className="h-4 w-4" aria-hidden />}
            <span className="hidden sm:inline">{saveLabel}</span>
            <span className="sm:hidden">Ruaj</span>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* ---------------- Slide rail ---------------- */}
        <aside className="sticky top-0 z-10 flex shrink-0 border-b-2 border-border bg-surface lg:static lg:w-56 lg:flex-col lg:border-b-0 lg:border-r-2">
          <ol className="flex min-w-0 flex-1 gap-2 overflow-x-auto p-3 lg:flex-col lg:overflow-y-auto lg:overflow-x-visible" aria-label="Pyetjet">
            {draft.questions.map((item, i) => {
              const hasError = showErrors && !!validation.questionErrors[i];
              return (
                <li
                  key={item.key}
                  draggable
                  onDragStart={() => setDragFrom(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragFrom !== null) move(dragFrom, i);
                    setDragFrom(null);
                  }}
                  onDragEnd={() => setDragFrom(null)}
                  className={cn("shrink-0", dragFrom === i && "opacity-40")}
                >
                  <button
                    type="button"
                    onClick={() => setCurrent(i)}
                    aria-current={i === index ? "step" : undefined}
                    className={cn(
                      "group relative flex w-36 flex-col gap-1.5 rounded-2xl border-2 p-2 text-left transition-colors lg:w-full",
                      i === index ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-border bg-surface hover:border-border-strong",
                      hasError && "border-red-400",
                    )}
                  >
                    <span className="flex items-center justify-between text-[12px] font-extrabold text-muted">
                      <span>
                        {i + 1}. {item.type === "true_false" ? "V / G" : item.type === "poll" ? "Sondazh" : item.type === "short_answer" ? "Me shkrim" : item.type === "ordering" ? "Renditje" : item.correct.length > 1 ? (item.selectAll ? "Të gjitha" : "Disa të sakta") : "Kuiz"}
                      </span>
                      {hasError ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-red-500" aria-label="Ka gabime" />
                      ) : item.points === 2 ? (
                        <span className="rounded bg-amber-100 px-1 text-[10px] text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">x2</span>
                      ) : null}
                    </span>
                    <span className="line-clamp-2 min-h-8 text-[12.5px] font-bold leading-4 text-fg">
                      {item.text.trim() || <span className="font-semibold text-muted/70">Pyetje e re</span>}
                    </span>
                    {item.type === "short_answer" ? (
                      <span className="flex h-6 items-center rounded-md border-2 border-border-strong bg-surface px-1.5 text-[11px] font-bold text-muted">
                        <span className="truncate">{item.options[0]?.trim() || "…"}</span>
                      </span>
                    ) : (
                    <span className="grid grid-cols-2 gap-1">
                      {item.options.map((o, oi) => (
                        <span
                          key={oi}
                          className={cn(
                            "h-2.5 rounded-sm",
                            ANSWER_STYLES[oi].tile.split(" ")[0],
                            !o.trim() && "opacity-35",
                            item.correct.includes(oi) && "ring-2 ring-lime-400 ring-offset-1 ring-offset-surface",
                          )}
                        />
                      ))}
                    </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="relative shrink-0 p-3 lg:border-t-2 lg:border-border">
            <Button variant="accent" onClick={() => setAddOpen((o) => !o)} className="h-full w-full lg:h-11" aria-expanded={addOpen}>
              <Plus className="h-4 w-4" strokeWidth={3} aria-hidden /> <span className="hidden sm:inline">Shto pyetje</span>
            </Button>
            {addOpen && (
              <div className="absolute right-3 top-full z-10 mt-2 w-64 rounded-2xl border-2 border-border bg-surface p-1.5 shadow-raised lg:bottom-full lg:left-3 lg:right-auto lg:top-auto lg:mb-2 lg:mt-0">
                <button
                  type="button"
                  onClick={() => addQuestion("multiple_choice")}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-indigo-100 p-2 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    <ListChecks className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">Zgjedhje e shumëfishtë</span>
                    <span className="block text-[13px] text-muted">2–6 përgjigje, një ose më shumë të sakta</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion("true_false")}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-lime-100 p-2 text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                    <ToggleLeft className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">E vërtetë / E gabuar</span>
                    <span className="block text-[13px] text-muted">Dy përgjigje</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion("short_answer")}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-sky-100 p-2 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                    <PenLine className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">Përgjigje me shkrim</span>
                    <span className="block text-[13px] text-muted">Nxënësi e shkruan vetë përgjigjen</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion("ordering")}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-rose-100 p-2 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                    <ListOrdered className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">Renditje</span>
                    <span className="block text-[13px] text-muted">Nxënësi i vendos përgjigjet me radhë</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion("poll")}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-amber-100 p-2 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    <BarChart3 className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">Sondazh</span>
                    <span className="block text-[13px] text-muted">Pyet mendimin, pa pikë</span>
                  </span>
                </button>
                <div className="my-1 border-t-2 border-border" />
                <button
                  type="button"
                  onClick={() => {
                    setAddOpen(false);
                    setDialog("paste");
                  }}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-sky-100 p-2 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                    <ClipboardPaste className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">Ngjit pyetje si tekst</span>
                    <span className="block text-[13px] text-muted">Shumë pyetje njëherësh</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddOpen(false);
                    setDialog("copy");
                  }}
                  className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2"
                >
                  <span className="rounded-lg bg-pink-100 p-2 text-pink-800 dark:bg-pink-950 dark:text-pink-300">
                    <Library className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block font-bold">Nga një kuiz tjetër</span>
                    <span className="block text-[13px] text-muted">Kopjo pyetje që ke bërë më parë</span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ---------------- Canvas ---------------- */}
        <main className="shrink-0 lg:min-h-0 lg:flex-1 lg:shrink lg:overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 sm:p-6 lg:p-8">
            {notice && showNotice && (
              <div className="relative">
                {notice}
                <button
                  type="button"
                  onClick={() => setShowNotice(false)}
                  className="absolute right-2 top-2 rounded-lg p-1 text-muted hover:text-fg"
                  aria-label="Mbyll njoftimin"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {restorable && (
              <Alert tone="info" title="Ke ndryshime të paruajtura">
                <p>
                  U gjet një version i paruajtur nga {formatDateTime(restorable.savedAt)} ({restorable.draft.questions.length} pyetje).
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" onClick={restoreDraft}>
                    <History className="h-4 w-4" aria-hidden /> Rikthe
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      forgetSavedDraft();
                      setRestorable(null);
                    }}
                  >
                    Hidhe
                  </Button>
                </div>
              </Alert>
            )}
            {saveError && <Alert tone="error" title="Ruajtja dështoi">{saveError}</Alert>}
            {showErrors && validation.quizErrors.length > 0 && (
              <Alert tone="error" title="Rregullo këto përpara se të ruash">
                <ul className="list-inside list-disc">
                  {validation.quizErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </Alert>
            )}

            <textarea
              value={q.text}
              onChange={(e) => setQuestion({ text: e.target.value }, `text:${q.key}`)}
              placeholder="Shkruaj pyetjen këtu…"
              aria-label={`Teksti i pyetjes ${index + 1}`}
              maxLength={1000}
              rows={2}
              className={cn(
                "w-full resize-none rounded-3xl border-2 bg-surface px-6 py-5 text-center font-display text-2xl font-semibold leading-snug text-fg shadow-card placeholder:text-muted/60 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 sm:text-3xl",
                showErrors && !q.text.trim() ? "border-red-400" : "border-border",
              )}
            />

            {/* Image */}
            <div className="flex justify-center">
              <ImagePicker key={q.key} value={q.imageUrl} onChange={(imageUrl) => setQuestion({ imageUrl })} />
            </div>

            {/* Answers */}
            {written ? (
              <WrittenAnswersEditor
                key={q.key}
                answers={q.options}
                onChange={(i, value) => setOption(i, value)}
                onAdd={() => setQuestion((old) => ({ ...old, options: [...old.options, ""] }))}
                onRemove={(i) => removeOption(i)}
              />
            ) : q.type === "ordering" ? (
              <OrderingEditor
                key={q.key}
                options={q.options}
                onChange={setOption}
                onAdd={() => setQuestion((old) => ({ ...old, options: [...old.options, ""] }))}
                onRemove={(i) => removeOption(i)}
                onMove={(from, to) =>
                  setQuestion((old) => {
                    const options = [...old.options];
                    const [item] = options.splice(from, 1);
                    options.splice(to, 0, item);
                    return { ...old, options };
                  })
                }
              />
            ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {q.options.map((option, i) => {
                const style = ANSWER_STYLES[i];
                const correct = q.correct.includes(i);
                const tf = q.type === "true_false";
                return (
                  <div
                    key={i}
                    className={cn(
                      "relative flex min-h-24 items-center gap-3 rounded-2xl px-4 py-3 transition-opacity",
                      style.tile,
                      style.text,
                      !option.trim() && !tf && "opacity-80",
                    )}
                  >
                    <AnswerIcon index={i} className="h-11 w-11" iconClassName="h-6 w-6" />
                    {tf ? (
                      <span className="flex-1 font-display text-xl font-semibold">{option}</span>
                    ) : (
                      <input
                        value={option}
                        onChange={(e) => setOption(i, e.target.value)}
                        placeholder={`Përgjigja ${i + 1}${i < 2 ? "" : " (opsionale)"}`}
                        aria-label={`Përgjigja ${i + 1}`}
                        maxLength={500}
                        className="min-w-0 flex-1 bg-transparent font-display text-xl font-semibold placeholder:text-current placeholder:opacity-60 focus:outline-none"
                      />
                    )}
                    {!tf && q.options.length > MIN_OPTIONS && (
                      <button
                        type="button"
                        onClick={() => removeOption(i)}
                        className="rounded-lg p-1 opacity-60 hover:bg-black/15 hover:opacity-100"
                        aria-label={`Hiq përgjigjen ${i + 1}`}
                        title="Hiq përgjigjen"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                    {!poll && (
                      <button
                        type="button"
                        onClick={() => setQuestion((old) => toggleCorrect(old, i))}
                        aria-pressed={correct}
                        aria-label={`Shëno përgjigjen ${i + 1} si të saktë`}
                        title={correct ? (tf ? "Përgjigja e saktë" : "E saktë: kliko për ta hequr") : "Shëno si të saktë"}
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center border-[3px] transition-transform active:scale-90",
                          tf ? "rounded-full" : "rounded-xl",
                          correct ? "border-white bg-lime-400 text-ink" : "border-white/80 bg-transparent hover:bg-white/20",
                      )}
                    >
                      {correct && <Check className="h-6 w-6" strokeWidth={3.5} />}
                    </button>
                    )}
                  </div>
                );
              })}
              {q.type !== "true_false" && q.options.length < MAX_OPTIONS && (
                <button
                  type="button"
                  onClick={() => setQuestion((old) => ({ ...old, options: [...old.options, ""] }))}
                  className="flex min-h-24 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-strong font-display text-lg font-semibold text-muted hover:border-indigo-400 hover:text-indigo-600"
                >
                  <Plus className="h-5 w-5" aria-hidden /> Shto përgjigje
                </button>
              )}
            </div>
            )}

            {multi && (
              <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-lime-300 bg-lime-50 p-3 text-center sm:flex-row sm:justify-between sm:text-left dark:border-lime-800 dark:bg-lime-950/30">
                <p className="text-[14px] font-bold">
                  {q.correct.length} përgjigje të sakta.{" "}
                  <span className="font-semibold text-muted">
                    {q.selectAll ? "Lojtarët duhet t'i zgjedhin të gjitha (dhe vetëm ato)." : "Çdonjëra prej tyre merr pikë."}
                  </span>
                </p>
                <SelectAllToggle value={q.selectAll} onChange={(selectAll) => setQuestion({ selectAll })} />
              </div>
            )}

            {/* Explanation, shown to everyone after the answer is revealed */}
            {!poll && (
              <div className="rounded-2xl border-2 border-dashed border-border bg-surface px-4 py-3">
                <label htmlFor={`explanation-${q.key}`} className="flex items-center gap-1.5 text-[14px] font-bold">
                  <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden /> Shpjegimi <span className="font-semibold text-muted">(opsional)</span>
                </label>
                <textarea
                  id={`explanation-${q.key}`}
                  value={q.explanation}
                  onChange={(e) => setQuestion({ explanation: e.target.value }, `explanation:${q.key}`)}
                  placeholder="Pse është kjo përgjigja e saktë? Klasa e sheh pasi zbulohet përgjigjja."
                  maxLength={MAX_EXPLANATION}
                  rows={2}
                  className="mt-1.5 w-full resize-y rounded-xl border-2 border-border bg-surface-2 px-3 py-2 text-[14.5px] focus:border-indigo-500 focus:bg-surface focus:outline-none"
                />
                {q.explanation.length > MAX_EXPLANATION - 80 && (
                  <p className="text-right text-[12px] font-semibold text-muted">
                    {q.explanation.length}/{MAX_EXPLANATION}
                  </p>
                )}
              </div>
            )}

            {qErrors ? (
              <Alert tone="error" title={`Pyetja ${index + 1}`}>
                <ul className="list-inside list-disc">
                  {qErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </Alert>
            ) : (
              <p className="flex items-center justify-center gap-1.5 text-center text-[14px] text-muted">
                <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
                {poll
                  ? "Sondazh: nuk ka përgjigje të saktë dhe nuk jep pikë. Klasa sheh se çfarë mendojnë të tjerët."
                  : written
                    ? "Shkronjat e mëdha, ë/e, ç/c dhe pika në fund nuk ndikojnë. Edhe pas lojës mund të pranosh një përgjigje tjetër."
                    : q.type === "ordering"
                    ? "Nxënësit i shohin përgjigjet të përziera. Merr pikë vetëm kush i vendos të gjitha në radhën e saktë."
                    : q.type === "true_false"
                    ? "Kliko rrethin te përgjigja e saktë."
                    : "Kliko katrorin te përgjigja e saktë. Mund të shënosh më shumë se një."}
              </p>
            )}
          </div>
        </main>

        {/* ---------------- Settings panel ---------------- */}
        <aside className="shrink-0 border-t-2 border-border bg-surface p-4 lg:w-72 lg:overflow-y-auto lg:border-l-2 lg:border-t-0">
          <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold">
            <Settings2 className="h-4 w-4 text-indigo-600" aria-hidden /> Pyetja {index + 1}
          </h2>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-muted">
                <ListChecks className="h-3.5 w-3.5" aria-hidden /> Lloji
              </span>
              <select
                value={q.type}
                onChange={(e) => setQuestion((old) => changeQuestionType(old, e.target.value as QuestionType))}
                className="h-11 w-full rounded-xl border-2 border-border bg-surface px-3 font-bold focus:border-indigo-500 focus:outline-none"
              >
                {(Object.keys(TYPE_LABEL) as QuestionType[]).map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-muted">
                <Timer className="h-3.5 w-3.5" aria-hidden /> Koha
              </span>
              <select
                value={q.timeLimit ?? ""}
                onChange={(e) => setQuestion({ timeLimit: e.target.value ? Number(e.target.value) : null })}
                className="h-11 w-full rounded-xl border-2 border-border bg-surface px-3 font-bold focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Sipas lojës (parazgjedhje)</option>
                {timeOptions.map((t) => (
                  <option key={t} value={t}>
                    {formatSeconds(t)}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-muted">
                <Star className="h-3.5 w-3.5" aria-hidden /> Pikët
              </span>
              {poll ? (
                <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-[13px] font-bold text-muted">Sondazhet nuk japin pikë.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="Pikët">
                  {([
                    [1, "Normale"],
                    [2, "Dyfishe"],
                    [0, "Pa pikë"],
                  ] as [QuestionPoints, string][]).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={q.points === value}
                      onClick={() => setQuestion({ points: value })}
                      className={cn(
                        "rounded-lg px-1 py-2 text-[13px] font-extrabold transition-colors",
                        q.points === value ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {multi && (
            <div className="mt-4">
              <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-muted">
                <CheckCheck className="h-3.5 w-3.5" aria-hidden /> Kur ka disa të sakta
              </span>
              <SelectAllToggle value={q.selectAll} onChange={(selectAll) => setQuestion({ selectAll })} full />
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2 border-t-2 border-border pt-4">
            <Button variant="secondary" size="sm" onClick={() => move(index, index - 1)} disabled={index === 0}>
              <ChevronUp className="h-4 w-4" aria-hidden /> Lart
            </Button>
            <Button variant="secondary" size="sm" onClick={() => move(index, index + 1)} disabled={index === draft.questions.length - 1}>
              <ChevronDown className="h-4 w-4" aria-hidden /> Poshtë
            </Button>
            <Button variant="secondary" size="sm" onClick={duplicate}>
              <Copy className="h-4 w-4" aria-hidden /> Dyfisho
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={remove}
              disabled={draft.questions.length === 1}
              className="text-red-600 hover:text-red-700 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Fshi
            </Button>
          </div>

          <div className="mt-5 border-t-2 border-border pt-4">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-extrabold uppercase tracking-wide text-muted">Përshkrimi i kuizit</span>
              <textarea
                value={draft.description}
                onChange={(e) => update((d) => ({ ...d, description: e.target.value }), "description")}
                placeholder="Për çfarë është ky kuiz? (opsionale)"
                maxLength={2000}
                rows={3}
                className="w-full resize-y rounded-xl border-2 border-border bg-surface px-3 py-2 text-[14px] focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <p className="mt-2 text-[13px] text-muted">
              {draft.questions.length} {draft.questions.length === 1 ? "pyetje" : "pyetje"} · tërhiqi kartat majtas për t&apos;i renditur
            </p>
          </div>
        </aside>
      </div>

      {dialog === "paste" && <PasteQuestionsDialog onClose={() => setDialog(null)} onAdd={insertQuestions} />}
      {dialog === "copy" && <CopyQuestionsDialog excludeQuizId={quizId} onClose={() => setDialog(null)} onAdd={insertQuestions} />}
      {dialog === "shortcuts" && <ShortcutsDialog onClose={() => setDialog(null)} />}
    </div>
  );
}

/** "Any correct answer scores" vs "players must pick all correct answers". */
function SelectAllToggle({ value, onChange, full = false }: { value: boolean; onChange: (v: boolean) => void; full?: boolean }) {
  return (
    <div className={cn("grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1", full ? "w-full" : "w-full sm:w-auto")} role="radiogroup" aria-label="Si vlerësohet">
      {([
        [false, "Mjafton njëra"],
        [true, "Duhen të gjitha"],
      ] as [boolean, string][]).map(([v, label]) => (
        <button
          key={label}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-extrabold transition-colors",
            value === v ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The steps of an ordering question, written in the right order. */
function OrderingEditor({
  options,
  onChange,
  onAdd,
  onRemove,
  onMove,
}: {
  options: string[];
  onChange: (index: number, value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
}) {
  return (
    <div className="rounded-3xl border-2 border-border bg-surface p-4 sm:p-5">
      <p className="flex items-center gap-2 font-bold">
        <ListOrdered className="h-4 w-4 text-indigo-600" aria-hidden /> Radha e saktë
      </p>
      <p className="mt-0.5 text-[14px] text-muted">Shkruaji në radhën e saktë, p.sh. ngjarjet sipas viteve, hapat e një detyre ose rreshtat e një programi.</p>
      <ol className="mt-3 space-y-2">
        {options.map((option, i) => (
          <li key={i} className="flex items-center gap-1.5 sm:gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-display font-bold text-white">{i + 1}</span>
            <input
              value={option}
              onChange={(e) => onChange(i, e.target.value)}
              placeholder={i === 0 ? "E para" : `E ${i + 1}-ta`}
              aria-label={`Vendi ${i + 1}`}
              maxLength={500}
              className="h-12 min-w-0 flex-1 rounded-xl border-2 border-border bg-surface-2 px-4 font-display text-lg font-semibold focus:border-indigo-500 focus:bg-surface focus:outline-none"
            />
            <button type="button" onClick={() => onMove(i, i - 1)} disabled={i === 0} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label={`Ngjite lart vendin ${i + 1}`} title="Lart">
              <ChevronUp className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => onMove(i, i + 1)} disabled={i === options.length - 1} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label={`Zbrite poshtë vendin ${i + 1}`} title="Poshtë">
              <ChevronDown className="h-4 w-4" />
            </button>
            {options.length > MIN_OPTIONS && (
              <button type="button" onClick={() => onRemove(i)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={`Hiq vendin ${i + 1}`} title="Hiq">
                <X className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ol>
      {options.length < MAX_OPTIONS && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onAdd}>
          <Plus className="h-4 w-4" aria-hidden /> Shto një tjetër
        </Button>
      )}
    </div>
  );
}

/** The answers that count as right on a question students answer in writing. */
function WrittenAnswersEditor({
  answers,
  onChange,
  onAdd,
  onRemove,
}: {
  answers: string[];
  onChange: (index: number, value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div className="rounded-3xl border-2 border-border bg-surface p-4 sm:p-5">
      <p className="flex items-center gap-2 font-bold">
        <PenLine className="h-4 w-4 text-indigo-600" aria-hidden /> Përgjigjet që pranohen
      </p>
      <p className="mt-0.5 text-[14px] text-muted">Shto edhe mënyra të tjera për ta shkruar, p.sh. “7” dhe “shtatë”.</p>
      <ul className="mt-3 space-y-2">
        {answers.map((answer, i) => (
          <li key={i} className="flex items-center gap-2">
            <input
              value={answer}
              onChange={(e) => onChange(i, e.target.value)}
              placeholder={i === 0 ? "Përgjigja e saktë" : "Mënyrë tjetër për ta shkruar"}
              aria-label={`Përgjigja e pranuar ${i + 1}`}
              maxLength={MAX_WRITTEN}
              className="h-12 min-w-0 flex-1 rounded-xl border-2 border-border bg-surface-2 px-4 font-display text-lg font-semibold focus:border-indigo-500 focus:bg-surface focus:outline-none"
            />
            {answers.length > 1 && (
              <button type="button" onClick={() => onRemove(i)} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label={`Hiq përgjigjen e pranuar ${i + 1}`} title="Hiq përgjigjen">
                <X className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {answers.length < MAX_OPTIONS && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onAdd}>
          <Plus className="h-4 w-4" aria-hidden /> Shto një tjetër
        </Button>
      )}
    </div>
  );
}
