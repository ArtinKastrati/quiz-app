"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { friendlyError } from "@/lib/errors";
import { parsePoints, pointsText, type GradebookData, type GradebookTest } from "@/lib/gradebook";
import { gradeFor, type GradeLimits } from "@/lib/grades";
import { createClient } from "@/lib/supabase/client";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Enter everyone's points in a paper or oral test, or change them later. */
export function TestDialog({ data, test, limits, onClose }: { data: GradebookData; test?: GradebookTest; limits: GradeLimits; onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(test?.title ?? "");
  const [date, setDate] = useState(test?.held_on ?? today);
  const [max, setMax] = useState(test ? pointsText(test.max_points) : "");
  const [rows, setRows] = useState(() =>
    data.students.map((s) => {
      const mark = test && data.marks?.find((m) => m.test_id === test.id && m.student_id === s.id);
      // Joined the class after the test: only gets a mark if one is entered.
      return { id: s.id, name: s.name, points: mark?.points != null ? pointsText(mark.points) : "", excused: mark?.excused ?? false, later: Boolean(test) && !mark };
    }),
  );
  const [dirty, setDirtyState] = useState(false);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setDirty = (value: boolean) => {
    setDirtyState(value);
    setError(null);
  };
  const list = useRef<HTMLOListElement>(null);

  const maximum = parsePoints(max);
  const validMax = maximum !== null && maximum > 0 && maximum <= 1000;
  const wrong = (text: string) => {
    const p = parsePoints(text);
    return p !== null && (Number.isNaN(p) || (validMax && p > maximum));
  };
  const absent = rows.filter((r) => !r.points.trim() && !(r.later && !r.excused)).length;

  function change(index: number, next: Partial<(typeof rows)[number]>) {
    setDirty(true);
    setRows((all) => all.map((r, i) => (i === index ? { ...r, ...next } : r)));
  }

  function close() {
    if (busy) return;
    if (dirty && !window.confirm("Rezultatet nuk janë ruajtur. T'i mbyllim pa i ruajtur?")) return;
    onClose();
  }

  async function run(kind: "save" | "delete") {
    setError(null);
    if (kind === "save") {
      if (!title.trim()) return setError("Shkruaj emrin e testit.");
      if (!date) return setError("Zgjidh datën e testit.");
      if (!validMax) return setError("Shkruaj sa pikë kishte testi, nga 1 deri në 1000.");
      const bad = rows.find((r) => wrong(r.points));
      if (bad) return setError(`Kontrollo pikët e ${bad.name}: duhet një numër nga 0 deri në ${max}.`);
      if (rows.every((r) => !r.points.trim())) return setError("Shkruaj pikët e të paktën një nxënësi.");
    }
    setBusy(kind);
    const supabase = createClient();
    const { error } =
      kind === "delete"
        ? await supabase.rpc("delete_class_test", { p_test_id: test?.id })
        : await supabase.rpc("save_class_test", {
            p_class_id: data.id,
            p_test_id: test?.id ?? null,
            p_title: title.trim(),
            p_held_on: date,
            p_max_points: maximum,
            p_marks: rows
              .filter((r) => !r.later || r.points.trim() || r.excused)
              .map((r) => ({ student_id: r.id, points: parsePoints(r.points), excused: r.excused })),
          });
    if (error) {
      setBusy(null);
      return setError(friendlyError(error, kind === "delete" ? "Testi nuk u fshi." : "Rezultatet nuk u ruajtën."));
    }
    router.refresh();
    onClose();
  }

  return (
    <Modal
      title={test ? "Ndrysho testin" : "Shto rezultatet e një testi"}
      description="Për teste me letër ose me gojë. Notat hyjnë te mesatarja si çdo kuiz."
      onClose={close}
      className="max-w-xl"
      footer={
        confirmDelete ? (
          <>
            <span className="mr-auto text-[14px] font-bold">Të fshihet testi me të gjitha pikët?</span>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} disabled={busy !== null}>
              Anulo
            </Button>
            <Button variant="danger" onClick={() => run("delete")} loading={busy === "delete"}>
              Fshi testin
            </Button>
          </>
        ) : (
          <>
            {test ? (
              <Button variant="ghost" className="mr-auto text-red-600 dark:text-red-400" onClick={() => setConfirmDelete(true)} disabled={busy !== null}>
                <Trash2 className="h-4 w-4" aria-hidden /> Fshi
              </Button>
            ) : (
              <span className="mr-auto text-[14px] font-bold text-muted">{absent > 0 && `${absent} pa pikë`}</span>
            )}
            <Button variant="secondary" onClick={close} disabled={busy !== null}>
              Anulo
            </Button>
            <Button onClick={() => run("save")} loading={busy === "save"}>
              Ruaj rezultatet
            </Button>
          </>
        )
      }
    >
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <Label htmlFor="test-title">Emri i testit</Label>
      <Input
        id="test-title"
        value={title}
        onChange={(e) => {
          setDirty(true);
          setTitle(e.target.value);
        }}
        placeholder="p.sh. Testi 1: Thyesat"
        maxLength={120}
        autoFocus={!test}
      />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="test-date">Data</Label>
          <Input
            id="test-date"
            type="date"
            value={date}
            onChange={(e) => {
              setDirty(true);
              setDate(e.target.value);
            }}
          />
        </div>
        <div>
          <Label htmlFor="test-max">Pikët maksimale</Label>
          <Input
            id="test-max"
            inputMode="decimal"
            value={max}
            onChange={(e) => {
              setDirty(true);
              setMax(e.target.value);
            }}
            placeholder="p.sh. 20"
            invalid={max.trim() !== "" && !validMax}
          />
        </div>
      </div>

      <p className="mt-5 text-[14px] font-bold">Pikët e nxënësve</p>
      <p className="mb-2 text-[13px] text-muted">Kush mbetet bosh, shënohet se mungoi. Mund të ngjitësh edhe një kolonë me pikë nga Excel.</p>
      <ol ref={list} className="divide-y divide-border">
        {rows.map((r, i) => {
          const p = parsePoints(r.points);
          const pct = validMax && p !== null && !wrong(r.points) ? Math.round((p / maximum) * 100) : null;
          return (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate font-bold" title={r.name}>
                {r.name}
              </span>
              {r.points.trim() ? (
                <span className="w-24 text-right text-[13px] text-muted">{pct !== null && `nota ${gradeFor(pct, limits)}`}</span>
              ) : (
                <label className="flex w-24 items-center justify-end gap-1.5 text-[13px] text-muted">
                  <input type="checkbox" checked={r.excused} onChange={(e) => change(i, { excused: e.target.checked })} className="h-4 w-4 accent-indigo-600" /> me arsye
                </label>
              )}
              <Input
                value={r.points}
                inputMode="decimal"
                aria-label={`Pikët e ${r.name}`}
                invalid={wrong(r.points)}
                className="!h-10 !w-20 text-center tabular-nums"
                onChange={(e) => change(i, { points: e.target.value, excused: false })}
                onKeyDown={(e) => {
                  const step = e.key === "Enter" || e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  const inputs = list.current?.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]');
                  inputs?.[i + step]?.focus();
                  inputs?.[i + step]?.select();
                }}
                onPaste={(e) => {
                  // A column of points fills this row and the ones below; blank cells stay blank.
                  const cells = e.clipboardData.getData("text").replace(/[\r\n]+$/, "").split(/\r?\n/);
                  if (cells.length < 2) return;
                  e.preventDefault();
                  setDirty(true);
                  setRows((all) => all.map((x, j) => (j >= i && j - i < cells.length ? { ...x, points: cells[j - i].trim(), excused: false } : x)));
                }}
              />
            </li>
          );
        })}
      </ol>
    </Modal>
  );
}
