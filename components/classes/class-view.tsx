"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, FileSpreadsheet, Pencil, Plus, Printer, SlidersHorizontal, Trash2 } from "lucide-react";
import { GradeLimitsForm } from "@/components/reports/grade-limits";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button, buttonClasses, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LocalTime } from "@/components/ui/local-time";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { buildGradebook, exportGradebook, gradebookBetween, type GradebookCell, type GradebookData, type GradebookGame, type GradebookTest } from "@/lib/gradebook";
import { DEFAULT_LIMITS, gradeFor, loadLimits, saveLimits, type GradeLimits } from "@/lib/grades";
import { createClient } from "@/lib/supabase/client";
import { ClassEditor } from "./class-editor";
import { MarkDialog } from "./mark-dialog";
import { TestDialog } from "./test-dialog";

function Grade({ pct, limits }: { pct: number; limits: GradeLimits }) {
  const grade = gradeFor(pct, limits);
  return (
    <span
      title={`${pct}% të sakta`}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg font-display text-[16px] font-bold tabular-nums",
        grade === 1
          ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
          : grade >= 4
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
            : "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
      )}
    >
      {grade}
    </span>
  );
}

const EMPTY_CELL: Record<Exclude<GradebookCell["state"], "played">, { text: string; title: string }> = {
  missed: { text: "mungoi", title: "Mungoi" },
  excused: { text: "me arsye", title: "Mungoi me arsye" },
  new: { text: "—", title: "U shtua në klasë pas këtij kuizi" },
  open: { text: "…", title: "Kuizi është ende i hapur" },
};

const DATE_INPUT = "mt-1 block h-10 rounded-xl border-2 border-border bg-surface px-3 text-[14px] font-semibold text-fg focus:border-indigo-500 focus:outline-none";

/** One class: every student's grade in every quiz. */
export function ClassView({ data }: { data: GradebookData }) {
  const router = useRouter();
  // Shows only a period, such as one half of the school year.
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const shown = useMemo(() => gradebookBetween(data, from, to), [data, from, to]);
  const book = useMemo(() => buildGradebook(shown), [shown]);
  const anyGames = data.games.some((g) => g.scored > 0) || Boolean(data.tests?.length);
  const printUrl = (student?: string) => {
    const query = new URLSearchParams();
    if (student) query.set("student", student);
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    const text = query.toString();
    return `/print/class/${data.id}${text ? `?${text}` : ""}`;
  };
  const [limits, setLimits] = useState<GradeLimits>(DEFAULT_LIMITS);
  const [editLimits, setEditLimits] = useState(false);
  const [editing, setEditing] = useState(false);
  // "new", or the test being changed.
  const [testDialog, setTestDialog] = useState<"new" | GradebookTest | null>(null);
  const [marking, setMarking] = useState<{ game: GradebookGame; student: { id: string; name: string }; cell: GradebookCell } | null>(null);
  const openTest = (id: string) => setTestDialog(data.tests?.find((t) => t.id === id) ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Saved on this device, so only known in the browser.
  useEffect(() => setLimits(loadLimits()), []);

  async function remove() {
    setBusy(true);
    const { error } = await createClient().from("classes").delete().eq("id", data.id);
    if (error) {
      setBusy(false);
      setConfirmDelete(false);
      return setError(friendlyError(error, "Klasa nuk u fshi."));
    }
    router.replace("/classes");
    router.refresh();
  }

  return (
    <>
      <PageHeader
        eyebrow={<BackLink href="/classes">Klasat</BackLink>}
        title={data.name}
        description={`${data.students.length} nxënës`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" aria-hidden /> Ndrysho nxënësit
            </Button>
            {book.games.length > 0 && (
              <a href={printUrl()} target="_blank" rel="noreferrer" className={buttonClasses("secondary", "md")} title="Një fletë për çdo nxënës, për prindërit">
                <Printer className="h-4 w-4" aria-hidden /> Fletët e nxënësve
              </a>
            )}
            <Button onClick={() => exportGradebook(shown, limits)} disabled={book.games.length === 0}>
              <FileSpreadsheet className="h-4 w-4" aria-hidden /> Excel
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(true)} aria-label="Fshi klasën" title="Fshi klasën" className="text-red-600 hover:text-red-700 dark:text-red-400">
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          </>
        }
      />
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="Ta fshij klasën?"
        description="Lista e nxënësve dhe libri i notave fshihen përgjithmonë. Kuizet dhe raportet e lojërave mbeten."
        confirmLabel="Fshi klasën"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
      {editing && <ClassEditor initial={data} onClose={() => setEditing(false)} />}
      {testDialog && <TestDialog data={data} test={testDialog === "new" ? undefined : testDialog} limits={limits} onClose={() => setTestDialog(null)} />}
      {marking && <MarkDialog {...marking} limits={limits} onClose={() => setMarking(null)} />}

      {!anyGames ? (
        <EmptyState
          icon={BookOpenCheck}
          title="Ende asnjë kuiz me këtë klasë"
          description="Te Kuizet e mia kliko Nis lojën dhe zgjidh këtë klasë, ose shto rezultatet e një testi me letër. Notat shfaqen këtu."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <LinkButton href="/quizzes">Te kuizet e mia</LinkButton>
              <Button variant="secondary" onClick={() => setTestDialog("new")}>
                <Plus className="h-4 w-4" aria-hidden /> Shto test
              </Button>
            </div>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Libri i notave"
            description="Kliko një notë ose mungesë për ta ndryshuar. Mungesat nuk e ulin mesataren."
            action={
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditLimits((o) => !o)} aria-expanded={editLimits}>
                  <SlidersHorizontal className="h-4 w-4" aria-hidden /> Kufijtë e notave
                </Button>
                <Button size="sm" onClick={() => setTestDialog("new")} title="Rezultatet e një testi me letër ose me gojë">
                  <Plus className="h-4 w-4" aria-hidden /> Shto test
                </Button>
              </div>
            }
          />
          {editLimits && (
            <GradeLimitsForm
              limits={limits}
              onClose={() => setEditLimits(false)}
              onSave={(next) => {
                setLimits(next);
                saveLimits(next);
                setEditLimits(false);
              }}
            />
          )}
          <div className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-3 text-[13px] font-bold text-muted">
            <label>
              Nga data
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={DATE_INPUT} />
            </label>
            <label>
              Deri më
              <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={DATE_INPUT} />
            </label>
            {(from || to) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFrom("");
                  setTo("");
                }}
              >
                Shfaq të gjitha
              </Button>
            )}
          </div>
          {book.games.length === 0 ? (
            <p className="px-5 py-10 text-center text-muted">Asnjë kuiz në këtë periudhë.</p>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 align-bottom text-xs text-muted">
                  <th className="sticky left-0 z-10 bg-surface px-5 py-3 text-left font-medium">Nxënësi</th>
                  <th className="px-3 py-3 text-center font-medium">Mesatarja</th>
                  {book.games.map((g) => (
                    <th key={g.id} className="min-w-28 max-w-40 px-3 py-3 text-center font-medium">
                      {g.mode === "manual" ? (
                        <button type="button" onClick={() => openTest(g.id)} className="block w-full hover:text-fg hover:underline" title={`Ndrysho: ${g.quiz_title}`}>
                          <span className="line-clamp-2 font-bold text-fg">{g.quiz_title}</span>
                          <LocalTime iso={g.created_at} withTime={false} />, me dorë
                        </button>
                      ) : (
                        <Link href={`/reports/${g.id}`} className="block hover:text-fg hover:underline" title={g.quiz_title}>
                          <span className="line-clamp-2 font-bold text-fg">{g.quiz_title}</span>
                          <LocalTime iso={g.created_at} />
                        </Link>
                      )}
                    </th>
                  ))}
                  <th className="px-5 py-3 text-center font-medium">Mungesa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {book.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className="sticky left-0 z-10 max-w-48 truncate bg-surface px-5 py-2 text-left font-bold">
                      <a href={printUrl(r.id)} target="_blank" rel="noreferrer" className="hover:underline" title={`Fleta e ${r.name}`}>
                        {r.name}
                      </a>
                    </th>
                    <td className="whitespace-nowrap px-3 py-2 text-center">
                      {r.average === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <Grade pct={r.average} limits={limits} />
                          <span className="w-10 text-left text-[13px] tabular-nums text-muted">{r.average}%</span>
                        </span>
                      )}
                    </td>
                    {r.cells.map((c, i) => {
                      const g = book.games[i];
                      const empty = c.state === "played" ? null : EMPTY_CELL[c.state];
                      const content =
                        c.pct !== null ? (
                          <Grade pct={c.pct} limits={limits} />
                        ) : (
                          <span className={cn("text-[13px]", c.state === "missed" ? "font-bold text-amber-700 dark:text-amber-300" : "text-muted")}>{empty?.text}</span>
                        );
                      return (
                        <td key={g.id} className="px-3 py-1 text-center">
                          {c.state === "open" ? (
                            <span title={empty?.title}>{content}</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => (g.mode === "manual" ? openTest(g.id) : setMarking({ game: g, student: { id: r.id, name: r.name }, cell: c }))}
                              className="relative inline-flex min-h-10 min-w-12 items-center justify-center rounded-xl px-1.5 hover:bg-surface-2"
                              aria-label={`${r.name}, ${g.quiz_title}: ${c.pct !== null ? `nota ${gradeFor(c.pct, limits)}` : empty?.title}. Ndrysho`}
                              title={c.pct !== null ? `${c.pct}% të sakta${c.mark ? ", shënuar me dorë" : ""}` : empty?.title}
                            >
                              {content}
                              {c.mark && c.pct !== null && g.mode !== "manual" && <span className="absolute right-0.5 top-1 text-[15px] font-bold leading-none text-muted" aria-hidden>*</span>}
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-5 py-2 text-center tabular-nums text-muted">
                      {r.missed || "—"}
                      {r.excused > 0 && <span className="block text-[12px]">{r.excused} me arsye</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border text-[13px] font-bold text-muted">
                  <th scope="row" className="sticky left-0 z-10 bg-surface px-5 py-3 text-left">
                    Klasa
                  </th>
                  <td className="px-3 py-3 text-center tabular-nums">{book.average === null ? "—" : `${book.average}%`}</td>
                  {book.gameAverages.map((a, i) => (
                    <td key={book.games[i].id} className="px-3 py-3 text-center tabular-nums">
                      {a === null ? "—" : `${a}%`}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            </table>
            {book.rows.some((r) => r.cells.some((c, i) => c.mark && c.pct !== null && book.games[i].mode !== "manual")) && (
              <p className="border-t border-border px-5 py-3 text-[13px] text-muted">* Notë e shënuar me dorë, në vend të rezultatit të kuizit.</p>
            )}
          </div>
          )}
        </Card>
      )}
    </>
  );
}
