"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DEFAULT_LIMITS, limitsOk, type GradeLimits } from "@/lib/grades";

/** Lets the teacher set from which percentage each grade starts. */
export function GradeLimitsForm({ limits, onSave, onClose }: { limits: GradeLimits; onSave: (limits: GradeLimits) => void; onClose: () => void }) {
  const [values, setValues] = useState(limits.map(String));
  const numbers = values.map((v) => Number(v));
  const ok = values.every((v) => v.trim() !== "") && limitsOk(numbers);
  return (
    <form
      className="border-b border-border bg-surface-2/50 px-5 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (limitsOk(numbers) && ok) onSave(numbers);
      }}
    >
      <p className="text-[14px] font-bold">Nga sa përqind fillon çdo notë?</p>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        {values.map((value, i) => (
          <label key={i} className="text-[13px] font-bold text-muted">
            Nota {i + 2}
            <span className="mt-1 flex items-center gap-1">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                value={value}
                onChange={(e) => setValues((all) => all.map((v, x) => (x === i ? e.target.value : v)))}
                className="h-10 w-18 rounded-xl border-2 border-border bg-surface px-2 text-center font-bold tabular-nums text-fg focus:border-indigo-500 focus:outline-none"
              />
              %
            </span>
          </label>
        ))}
      </div>
      {!ok && <p className="mt-2 text-[13px] font-semibold text-red-600 dark:text-red-400">Çdo notë duhet të fillojë më lart se ajo para saj, nga 1 deri në 100.</p>}
      <p className="mt-2 text-[13px] text-muted">Nën {values[0] || "…"}% nota është 1. Kufijtë ruhen në këtë pajisje për të gjitha raportet.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!ok}>
          Ruaj
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setValues(DEFAULT_LIMITS.map(String))}>
          Kthe si në fillim
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Anulo
        </Button>
      </div>
    </form>
  );
}
