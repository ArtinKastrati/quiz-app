"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, FileSpreadsheet, Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import { GradeLimitsForm } from "@/components/reports/grade-limits";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LocalTime } from "@/components/ui/local-time";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { buildGradebook, exportGradebook, type GradebookCell, type GradebookData } from "@/lib/gradebook";
import { DEFAULT_LIMITS, gradeFor, loadLimits, saveLimits, type GradeLimits } from "@/lib/grades";
import { createClient } from "@/lib/supabase/client";
import { ClassEditor } from "./class-editor";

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
  missed: { text: "mungoi", title: "Nuk e bëri këtë kuiz" },
  new: { text: "—", title: "U shtua në klasë pas këtij kuizi" },
  open: { text: "…", title: "Kuizi është ende i hapur" },
};

/** One class: every student's grade in every quiz. */
export function ClassView({ data }: { data: GradebookData }) {
  const router = useRouter();
  const book = useMemo(() => buildGradebook(data), [data]);
  const [limits, setLimits] = useState<GradeLimits>(DEFAULT_LIMITS);
  const [editLimits, setEditLimits] = useState(false);
  const [editing, setEditing] = useState(false);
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
            <Button onClick={() => exportGradebook(data, limits)} disabled={book.games.length === 0}>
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

      {book.games.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="Ende asnjë kuiz me këtë klasë"
          description="Te Kuizet e mia kliko Nis lojën dhe zgjidh këtë klasë. Notat shfaqen këtu."
          action={<LinkButton href="/quizzes">Te kuizet e mia</LinkButton>}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Libri i notave"
            description="Kliko një kuiz për raportin e tij. Mungesat nuk e ulin mesataren."
            action={
              <Button variant="secondary" size="sm" onClick={() => setEditLimits((o) => !o)} aria-expanded={editLimits}>
                <SlidersHorizontal className="h-4 w-4" aria-hidden /> Kufijtë e notave
              </Button>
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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 align-bottom text-xs text-muted">
                  <th className="sticky left-0 z-10 bg-surface px-5 py-3 text-left font-medium">Nxënësi</th>
                  <th className="px-3 py-3 text-center font-medium">Mesatarja</th>
                  {book.games.map((g) => (
                    <th key={g.id} className="min-w-28 max-w-40 px-3 py-3 text-center font-medium">
                      <Link href={`/reports/${g.id}`} className="block hover:text-fg hover:underline" title={g.quiz_title}>
                        <span className="line-clamp-2 font-bold text-fg">{g.quiz_title}</span>
                        <LocalTime iso={g.created_at} />
                      </Link>
                    </th>
                  ))}
                  <th className="px-5 py-3 text-center font-medium">Mungesa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {book.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className="sticky left-0 z-10 max-w-48 truncate bg-surface px-5 py-2 text-left font-bold">
                      {r.name}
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
                    {r.cells.map((c, i) => (
                      <td key={book.games[i].id} className="px-3 py-2 text-center">
                        {c.pct !== null ? (
                          <Grade pct={c.pct} limits={limits} />
                        ) : (
                          <span className="text-[13px] text-muted" title={EMPTY_CELL[c.state as "missed"].title}>
                            {EMPTY_CELL[c.state as "missed"].text}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="px-5 py-2 text-center tabular-nums text-muted">{r.missed || "—"}</td>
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
          </div>
        </Card>
      )}
    </>
  );
}
