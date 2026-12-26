"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { friendlyError } from "@/lib/errors";
import { parsePoints, pointsText, type GradebookCell, type GradebookGame } from "@/lib/gradebook";
import { gradeFor, type GradeLimits } from "@/lib/grades";
import { createClient } from "@/lib/supabase/client";

/** One student's result in one quiz: enter a make-up, or excuse the absence. */
export function MarkDialog({
  game,
  student,
  cell,
  limits,
  onClose,
}: {
  game: GradebookGame;
  student: { id: string; name: string };
  cell: GradebookCell;
  limits: GradeLimits;
  onClose: () => void;
}) {
  const router = useRouter();
  const [points, setPoints] = useState(cell.mark?.points != null ? pointsText(cell.mark.points) : "");
  const [max, setMax] = useState(pointsText(cell.mark?.max_points ?? game.scored));
  const [busy, setBusy] = useState<"points" | "excused" | "clear" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const p = parsePoints(points);
  const m = parsePoints(max);
  const valid = p !== null && m !== null && m > 0 && m <= 1000 && p >= 0 && p <= m;
  const pct = valid ? Math.round((p / m) * 100) : null;

  async function save(kind: "points" | "excused" | "clear") {
    setError(null);
    if (kind === "points" && !valid) return setError("Shkruaj pikët si numër, jo më shumë se maksimumi.");
    setBusy(kind);
    const { error } = await createClient().rpc("set_class_mark", {
      p_game_id: game.id,
      p_student_id: student.id,
      p_points: kind === "points" ? p : null,
      p_max_points: kind === "points" ? m : null,
      p_excused: kind === "excused",
    });
    if (error) {
      setBusy(null);
      return setError(friendlyError(error, "Rezultati nuk u ruajt."));
    }
    router.refresh();
    onClose();
  }

  const now =
    cell.state === "excused"
      ? "Mungoi me arsye."
      : cell.pct !== null
        ? `Tani: nota ${gradeFor(cell.pct, limits)} (${cell.pct}%)${cell.mark ? ", shënuar me dorë" : ""}.`
        : cell.state === "new"
          ? "U shtua në klasë pas këtij kuizi."
          : "Mungoi në këtë kuiz.";

  return (
    <Modal
      title={student.name}
      description={
        <>
          <span className="font-bold text-fg">{game.quiz_title}</span>
          <br />
          {now}
        </>
      }
      onClose={() => !busy && onClose()}
      className="max-w-md"
      footer={
        <>
          {cell.mark && (
            <Button variant="ghost" className="mr-auto" onClick={() => save("clear")} loading={busy === "clear"} disabled={busy !== null} title="Kthe atë që doli nga kuizi">
              Hiq shënimin
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={busy !== null}>
            Anulo
          </Button>
          <Button onClick={() => save("points")} loading={busy === "points"} disabled={busy !== null}>
            Ruaj notën
          </Button>
        </>
      }
    >
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void save("points");
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="mark-points">{cell.state === "played" ? "Pikët e reja" : "Pikët e plotësimit"}</Label>
            <Input id="mark-points" inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} autoFocus />
          </div>
          <div>
            <Label htmlFor="mark-max">Nga gjithsej</Label>
            <Input id="mark-max" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
          </div>
        </div>
        {/* Enter submits a form with two fields only when it has a submit button. */}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden>
          Ruaj
        </button>
      </form>
      <p className="mt-2 min-h-5 text-[14px] text-muted">{pct !== null && `Nota ${gradeFor(pct, limits)} (${pct}%). Raporti i kuizit nuk ndryshon.`}</p>
      {(cell.state === "missed" || cell.state === "new") && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t-2 border-border pt-4">
          <span className="text-[14px]">Nuk do ta plotësojë?</span>
          <Button variant="secondary" size="sm" onClick={() => save("excused")} loading={busy === "excused"} disabled={busy !== null}>
            Mungoi me arsye
          </Button>
        </div>
      )}
    </Modal>
  );
}
