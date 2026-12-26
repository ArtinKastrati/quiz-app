"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { parseQuestionsText, TEXT_IMPORT_EXAMPLE } from "@/lib/import/text";
import { optionLabel } from "@/lib/answers";
import type { QuestionDraft } from "@/lib/types";

/** Paste many questions at once as plain text. */
export function PasteQuestionsDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (questions: QuestionDraft[]) => void }) {
  const [text, setText] = useState("");
  const result = useMemo(() => parseQuestionsText(text), [text]);
  const count = result.questions.length;

  return (
    <Modal
      title="Ngjit pyetje si tekst"
      description="Një pyetje për bllok, me një rresht bosh mes tyre. Shëno përgjigjen e saktë me * para saj."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Anulo
          </Button>
          <Button onClick={() => onAdd(result.questions)} disabled={count === 0}>
            {count === 0 ? "Shto pyetjet" : `Shto ${count} ${count === 1 ? "pyetje" : "pyetje"}`}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1fr_15rem]">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={TEXT_IMPORT_EXAMPLE}
          aria-label="Pyetjet si tekst"
          autoFocus
          rows={14}
          className="min-h-64 w-full resize-y rounded-2xl border-2 border-border bg-surface-2 p-4 font-mono text-[13.5px] leading-relaxed focus:border-indigo-500 focus:bg-surface focus:outline-none"
        />
        <div className="space-y-3 text-[13px] text-muted">
          <p className="font-bold text-fg">Si shkruhet</p>
          <ul className="list-inside list-disc space-y-1.5">
            <li>
              <code className="rounded bg-surface-2 px-1">*</code> para përgjigjes së saktë, ose rreshti <code className="rounded bg-surface-2 px-1">Përgjigja: b</code>
            </li>
            <li>Disa të sakta: shëno disa me *</li>
            <li>
              <code className="rounded bg-surface-2 px-1">[të gjitha]</code> lojtarët duhet t&apos;i zgjedhin të gjitha
            </li>
            <li>
              <code className="rounded bg-surface-2 px-1">[x2]</code> pikë të dyfishta
            </li>
            <li>
              <code className="rounded bg-surface-2 px-1">[sondazh]</code> pa përgjigje të saktë
            </li>
            <li>
              <code className="rounded bg-surface-2 px-1">[rendit]</code> nxënësit i vendosin me radhë (shkruaji në radhën e saktë)
            </li>
            <li>Vetëm &quot;E vërtetë&quot; dhe &quot;E gabuar&quot; bëhet pyetje V/G</li>
          </ul>
          <button type="button" onClick={() => setText(TEXT_IMPORT_EXAMPLE)} className="font-bold text-indigo-600 hover:underline dark:text-indigo-400">
            Provo me shembullin
          </button>
        </div>
      </div>

      {text.trim() && (
        <div className="mt-4 space-y-3">
          {result.errors.length > 0 && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-3 text-[13.5px] dark:border-amber-800 dark:bg-amber-950/30">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden /> Këto nuk do të shtohen:
              </p>
              <ul className="mt-1 list-inside list-disc text-muted">
                {result.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {count > 0 && (
            <ol className="space-y-2" aria-label="Pyetjet që do të shtohen">
              {result.questions.map((q, i) => (
                <li key={q.key} className="rounded-2xl border-2 border-border p-3">
                  <p className="text-[14px] font-bold">
                    {i + 1}. {q.text}
                    <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-extrabold text-muted">
                      {q.type === "true_false" ? "V / G" : q.type === "poll" ? "Sondazh" : q.type === "short_answer" ? "Me shkrim" : q.type === "ordering" ? "Renditje" : q.correct.length > 1 ? (q.selectAll ? "Të gjitha" : "Disa të sakta") : "Kuiz"}
                      {q.points === 2 ? " · x2" : ""}
                    </span>
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {q.options.map((o, oi) => (
                      <li
                        key={oi}
                        className={
                          q.correct.includes(oi)
                            ? "inline-flex items-center gap-1 rounded-lg bg-lime-100 px-2 py-0.5 text-[13px] font-bold text-lime-900 dark:bg-lime-950 dark:text-lime-200"
                            : "rounded-lg bg-surface-2 px-2 py-0.5 text-[13px] text-muted"
                        }
                      >
                        {q.correct.includes(oi) && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="E saktë" />}
                        {q.type === "ordering" && `${oi + 1}. `}
                        {optionLabel(o)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Modal>
  );
}
