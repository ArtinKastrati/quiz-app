"use client";

import Link from "next/link";
import { LocalTime } from "@/components/ui/local-time";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDownUp, CalendarDays, Copy, FileJson, FileSpreadsheet, FileUp, HelpCircle, Library, Pencil, Play, PlusCircle, Search, Trash2, Printer, Share2, Tag, Link2, Globe, CheckSquare, Square, X } from "lucide-react";
import { HostLiveButton } from "@/components/live/host-live-button";
import { QuizCover } from "@/components/quiz/quiz-avatar";
import { Alert } from "@/components/ui/alert";
import { Menu } from "@/components/ui/menu";
import { buttonClasses, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form";
import { friendlyError } from "@/lib/errors";
import { downloadQuizJson, downloadQuizXlsx } from "@/lib/export";
import { rowsToDraft } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import { PublicBadge, PublishDialog } from "@/components/library/publish-dialog";
import { ShareQuizDialog } from "./share-quiz-dialog";
import { BulkTagDialog, TagsDialog } from "./tags-dialog";
import { cn } from "@/lib/cn";
import type { QuestionRow, QuizSummary } from "@/lib/types";

type SortKey = "updated" | "created" | "title" | "questions";
const SORTS: [SortKey, string][] = [
  ["updated", "Ndryshuar së fundi"],
  ["created", "Më të rejat"],
  ["title", "Titulli (A–Z)"],
  ["questions", "Më shumë pyetje"],
];

export function QuizList({
  quizzes: initial,
  searchable = true,
  publishId,
}: {
  quizzes: QuizSummary[];
  searchable?: boolean;
  /** Opens the "make public" dialog for this quiz. */
  publishId?: string;
}) {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState(initial);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<QuizSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("updated");
  const [error, setError] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sharing, setSharing] = useState<QuizSummary | null>(null);
  const [publishing, setPublishing] = useState<QuizSummary | null>(null);
  const [openedFor, setOpenedFor] = useState<string | undefined>();
  if (publishId !== openedFor) {
    setOpenedFor(publishId);
    setPublishing(initial.find((q) => q.id === publishId) ?? null);
  }
  const [tagging, setTagging] = useState<QuizSummary | null>(null);
  // Select several quizzes to tag or delete them together.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  async function bulkDelete() {
    const ids = [...selected];
    setBulkBusy(true);
    setError(null);
    const { error, count } = await createClient().from("quizzes").delete({ count: "exact" }).in("id", ids);
    setBulkBusy(false);
    setBulkDeleteOpen(false);
    if (error) return setError(friendlyError(error));
    if (count !== null && count < ids.length) {
      setError(count === 0 ? "Asnjë kuiz nuk u fshi. Mund të jenë fshirë tashmë." : `U fshinë ${count} nga ${ids.length} kuize.`);
    }
    setQuizzes((list) => list.filter((q) => !selected.has(q.id)));
    stopSelecting();
    router.refresh();
  }

  // Every tag in use, most used first.
  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    quizzes.forEach((q) => q.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "sq")).map(([t]) => t);
  }, [quizzes]);
  const activeTag = tagFilter && allTags.includes(tagFilter) ? tagFilter : null;

  function patchQuiz(id: string, patch: Partial<QuizSummary>) {
    setQuizzes((list) => list.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  // Keep in sync when the server sends fresh data (router.refresh()).
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setQuizzes(initial);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = quizzes.filter(
      (quiz) =>
        (!activeTag || quiz.tags.includes(activeTag)) &&
        (!q || quiz.title.toLowerCase().includes(q) || quiz.description.toLowerCase().includes(q) || quiz.tags.some((t) => t.toLowerCase().includes(q))),
    );
    if (!searchable) return list;
    const by: Record<SortKey, (a: QuizSummary, b: QuizSummary) => number> = {
      updated: (a, b) => b.updated_at.localeCompare(a.updated_at),
      created: (a, b) => b.created_at.localeCompare(a.created_at),
      title: (a, b) => a.title.localeCompare(b.title, "sq", { sensitivity: "base" }),
      questions: (a, b) => b.question_count - a.question_count,
    };
    return list.sort(by[sort]);
  }, [quizzes, query, sort, searchable, activeTag]);

  async function downloadQuiz(quiz: QuizSummary, format: "json" | "xlsx") {
    setDownloading(quiz.id);
    setError(null);
    try {
      const { data, error } = await createClient().from("questions").select("*").eq("quiz_id", quiz.id).order("position");
      if (error) throw error;
      const draft = rowsToDraft(quiz, (data ?? []) as QuestionRow[]);
      if (format === "json") downloadQuizJson(draft);
      else await downloadQuizXlsx(draft);
    } catch (e) {
      setError(friendlyError(e, "Kuizi nuk u shkarkua."));
    } finally {
      setDownloading(null);
    }
  }

  async function duplicate(quiz: QuizSummary) {
    setDuplicating(quiz.id);
    setError(null);
    try {
      const { error } = await createClient().rpc("duplicate_quiz", { p_quiz_id: quiz.id });
      if (error) throw error;
      router.refresh();
    } catch (e) {
      setError(friendlyError(e, "Kuizi nuk u dyfishua."));
    } finally {
      setDuplicating(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    let error: unknown = null;
    let count: number | null = null;
    try {
      const res = await createClient().from("quizzes").delete({ count: "exact" }).eq("id", pendingDelete.id);
      error = res.error;
      count = res.count;
    } catch (e) {
      error = e;
    }
    setDeleting(false);

    if (error || count === 0) {
      setError(error ? friendlyError(error) : "Kuizi nuk u fshi. Mund të jetë fshirë tashmë.");
      setPendingDelete(null);
      router.refresh();
      return;
    }
    setQuizzes((list) => list.filter((q) => q.id !== pendingDelete.id));
    setPendingDelete(null);
    router.refresh();
  }

  if (quizzes.length === 0) {
    return (
      <EmptyState
        icon={Library}
        title="Ende asnjë kuiz"
        description="Fillo me një kuiz të gatshëm nga mësues të tjerë, krijo një nga e para, ose importoje nga JSON, CSV ose Excel."
        action={
          <>
            <LinkButton href="/library" variant="accent">
              <Globe className="h-4 w-4" aria-hidden /> Gjej një kuiz gati
            </LinkButton>
            <LinkButton href="/quizzes/create">
              <PlusCircle className="h-4 w-4" aria-hidden /> Krijo kuiz
            </LinkButton>
            <LinkButton href="/quizzes/import" variant="secondary">
              <FileUp className="h-4 w-4" aria-hidden /> Importo kuiz
            </LinkButton>
          </>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {error && <Alert tone="error">{error}</Alert>}

      {searchable && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Kërko kuize…"
              aria-label="Kërko kuize sipas titullit ose përshkrimit"
              className="pl-10"
            />
          </div>
          <button
            type="button"
            onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
            aria-pressed={selecting}
            className={buttonClasses(selecting ? "primary" : "secondary", "md", "sm:ml-auto")}
          >
            <CheckSquare className="h-4 w-4" aria-hidden /> {selecting ? "Mbaro zgjedhjen" : "Zgjidh disa"}
          </button>
          <label className="flex items-center gap-2">
            <ArrowDownUp className="h-4 w-4 text-muted" aria-hidden />
            <span className="sr-only">Rendit sipas</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-11 rounded-xl border-2 border-border bg-surface px-3 text-[14px] font-bold focus:border-indigo-500 focus:outline-none"
            >
              {SORTS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {searchable && allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtro sipas etiketës">
          <Tag className="mr-1 h-4 w-4 text-muted" aria-hidden />
          {[null, ...allTags].map((t) => (
            <button
              key={t ?? "__all"}
              type="button"
              onClick={() => setTagFilter(t)}
              aria-pressed={activeTag === t}
              className={cn(
                "rounded-full border-2 px-3 py-1 text-[13px] font-bold transition-colors",
                activeTag === t ? "border-indigo-600 bg-indigo-600 text-white" : "border-border bg-surface text-muted hover:border-indigo-300 hover:text-fg",
              )}
            >
              {t ?? "Të gjitha"}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-border bg-surface px-4 py-12 text-center text-muted">
          {query ? <>Asnjë kuiz nuk përputhet me “{query}”{activeTag ? <> te “{activeTag}”</> : null}.</> : <>Asnjë kuiz me etiketën “{activeTag}”.</>}
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((quiz) => (
            <Card
              key={quiz.id}
              className={cn(
                "group/card relative flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-raised",
                selecting && selected.has(quiz.id) && "ring-4 ring-indigo-500",
              )}
            >
              {selecting && (
                <button
                  type="button"
                  onClick={() => toggleSelected(quiz.id)}
                  className="absolute inset-0 z-10 flex items-start justify-start rounded-[inherit] p-3"
                  aria-pressed={selected.has(quiz.id)}
                  aria-label={`${selected.has(quiz.id) ? "Hiq nga zgjedhja" : "Zgjidh"} ${quiz.title}`}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg border-2 shadow",
                      selected.has(quiz.id) ? "border-indigo-600 bg-indigo-600 text-white" : "border-white bg-white/90 text-transparent",
                    )}
                  >
                    {selected.has(quiz.id) ? <CheckSquare className="h-5 w-5" aria-hidden /> : <Square className="h-5 w-5" aria-hidden />}
                  </span>
                </button>
              )}
              <Link href={`/quizzes/${quiz.id}/edit`} aria-label={`Ndrysho ${quiz.title}`}>
                <QuizCover id={quiz.id} title={quiz.title}>
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-1 text-[13px] font-extrabold text-white backdrop-blur-sm">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden />
                    {quiz.question_count} pyetje
                  </span>
                </QuizCover>
              </Link>
              <div className="flex-1 px-5 pb-3 pt-4">
                <Link href={`/quizzes/${quiz.id}/edit`} className="block">
                  <h3 className="line-clamp-1 text-xl font-semibold text-fg hover:text-indigo-600 dark:hover:text-indigo-400">{quiz.title}</h3>
                </Link>
                <p className="mt-1 line-clamp-2 min-h-10 text-[14px] leading-5 text-muted">
                  {quiz.description || <span className="text-muted/60">Pa përshkrim</span>}
                </p>
                {(quiz.tags.length > 0 || quiz.share_token || quiz.publication?.active) && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    <PublicBadge publication={quiz.publication} onClick={() => setPublishing(quiz)} />
                    {quiz.share_token && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[12px] font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300" title="Ka një lidhje për ndarje">
                        <Link2 className="h-3 w-3" aria-hidden /> E ndarë
                      </span>
                    )}
                    {quiz.tags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTagFilter(t)}
                        className="rounded-full bg-indigo-50 px-2 py-0.5 text-[12px] font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                        title={`Shfaq kuizet me “${t}”`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                  <LocalTime iso={quiz.created_at} withTime={false} />
                </p>
              </div>
              <div className="flex items-center gap-2 px-4 pb-4">
                <HostLiveButton quizId={quiz.id} disabled={quiz.question_count === 0} variant="primary" />
                <Link
                  href={`/quizzes/${quiz.id}/play`}
                  className={buttonClasses("secondary", "sm", quiz.question_count === 0 ? "pointer-events-none opacity-50" : "")}
                  aria-disabled={quiz.question_count === 0}
                  title="Luaje vetë për ta provuar"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden /> Provo
                </Link>
                <div className="ml-auto flex items-center gap-0.5">
                  <Link
                    href={`/quizzes/${quiz.id}/edit`}
                    className={buttonClasses("ghost", "icon-sm")}
                    aria-label={`Ndrysho ${quiz.title}`}
                    title="Ndrysho kuizin"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Link>
                  <Menu
                    label={`Më shumë veprime për ${quiz.title}`}
                    items={[
                      { label: duplicating === quiz.id ? "Duke dyfishuar…" : "Dyfisho", icon: Copy, onSelect: () => duplicate(quiz), disabled: duplicating !== null },
                      {
                        label: "Shkarko në Excel",
                        icon: FileSpreadsheet,
                        onSelect: () => downloadQuiz(quiz, "xlsx"),
                        disabled: downloading !== null || quiz.question_count === 0,
                      },
                      {
                        label: "Shkarko në JSON",
                        icon: FileJson,
                        onSelect: () => downloadQuiz(quiz, "json"),
                        disabled: downloading !== null || quiz.question_count === 0,
                      },
                      { label: "Etiketat", icon: Tag, onSelect: () => setTagging(quiz) },
                      {
                        label: quiz.publication?.active ? "Në bibliotekën publike" : "Bëje publik",
                        icon: Globe,
                        onSelect: () => setPublishing(quiz),
                        disabled: quiz.question_count === 0,
                      },
                      { label: quiz.share_token ? "Lidhja për ndarje" : "Ndaj me mësues", icon: Share2, onSelect: () => setSharing(quiz) },
                      {
                        label: "Printo / PDF",
                        icon: Printer,
                        onSelect: () => window.open(`/print/${quiz.id}`, "_blank", "noopener"),
                        disabled: quiz.question_count === 0,
                      },
                      { label: "Fshi", icon: Trash2, onSelect: () => setPendingDelete(quiz), danger: true },
                    ]}
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selecting && (
        <div className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl border-2 border-border bg-surface p-2 pl-4 shadow-raised">
          <span className="font-bold">{selected.size} të zgjedhur{selected.size === 1 ? "" : "a"}</span>
          <button
            type="button"
            onClick={() => setSelected(selected.size === filtered.length ? new Set() : new Set(filtered.map((q) => q.id)))}
            className="rounded-lg px-2 py-1 text-[14px] font-bold text-indigo-600 hover:bg-surface-2 dark:text-indigo-400"
          >
            {selected.size === filtered.length && filtered.length > 0 ? "Hiq të gjitha" : "Zgjidh të gjitha"}
          </button>
          <button type="button" onClick={() => setBulkTagOpen(true)} disabled={selected.size === 0} className={buttonClasses("secondary", "sm")}>
            <Tag className="h-4 w-4" aria-hidden /> Shto etiketë
          </button>
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            disabled={selected.size === 0}
            className={buttonClasses("secondary", "sm", "text-red-600 dark:text-red-400")}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Fshi
          </button>
          <button type="button" onClick={stopSelecting} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Mbaro zgjedhjen">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {bulkTagOpen && (
        <BulkTagDialog
          quizzes={quizzes.filter((q) => selected.has(q.id))}
          known={allTags}
          onClose={() => setBulkTagOpen(false)}
          onSaved={(updates) => {
            setQuizzes((list) => list.map((q) => (updates[q.id] ? { ...q, tags: updates[q.id] } : q)));
            setBulkTagOpen(false);
          }}
        />
      )}
      <ConfirmDialog
        open={bulkDeleteOpen}
        title={`Të fshij ${selected.size} kuize?`}
        description="Kuizet e zgjedhura bashkë me pyetjet dhe rezultatet do të fshihen përgjithmonë. Kjo nuk kthehet pas."
        confirmLabel={`Fshi ${selected.size}`}
        loading={bulkBusy}
        onConfirm={bulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />
      {sharing && (
        <ShareQuizDialog
          quiz={sharing}
          onClose={() => setSharing(null)}
          onChange={(share_token) => patchQuiz(sharing.id, { share_token })}
        />
      )}
      {publishing && (
        <PublishDialog
          quiz={publishing}
          onClose={() => setPublishing(null)}
          onChange={(publication) => {
            patchQuiz(publishing.id, { publication });
            // Stay open on the "it is public" view; close after taking it down.
            if (publication?.active) setPublishing({ ...publishing, publication });
            else setPublishing(null);
          }}
        />
      )}
      {tagging && (
        <TagsDialog
          quiz={tagging}
          known={allTags}
          onClose={() => setTagging(null)}
          onSaved={(tags) => {
            patchQuiz(tagging.id, { tags });
            setTagging(null);
          }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Ta fshij kuizin?"
        description={
          <>
            “{pendingDelete?.title}” bashkë me pyetjet dhe rezultatet do të fshihen përgjithmonë. Kjo nuk kthehet pas.
          </>
        }
        confirmLabel="Fshi kuizin"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
