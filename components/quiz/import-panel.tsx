"use client";

import { useRef, useState } from "react";
import { FileJson, FileSpreadsheet, FileText, FileUp, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { ACCEPTED_EXTENSIONS, downloadXlsxTemplate, ImportError, importQuizFile, type ImportResult } from "@/lib/import";
import { QuizEditor } from "./quiz-editor";

const FORMAT_LABEL = { json: "JSON", csv: "CSV", xlsx: "Excel" } as const;

export function ImportPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(ImportResult & { fileName: string; nonce: number }) | null>(null);
  const [xlsxBusy, setXlsxBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setParsing(true);
    try {
      const parsed = await importQuizFile(file);
      setResult({ ...parsed, fileName: file.name, nonce: Date.now() });
    } catch (e) {
      setResult(null);
      setError(
        e instanceof ImportError ? e.message : "Skedari nuk u lexua. Sigurohu që është një skedar i vlefshëm JSON, CSV ose Excel (.xlsx).",
      );
    } finally {
      setParsing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  if (result) {
    const { draft, warnings, format, fileName } = result;
    const notice =
      warnings.length > 0 ? (
        <Alert
          tone="warning"
          title={`${fileName}: ${warnings.length} ${warnings.length === 1 ? "gjë duhet parë" : "gjëra duhen parë"} përpara se të ruash`}
        >
          <ul className="max-h-40 list-inside list-disc overflow-y-auto pr-6">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Alert>
      ) : (
        <Alert tone="success" title={`${fileName} u lexua (${FORMAT_LABEL[format]})`}>
          U gjetën {draft.questions.length} pyetje. Shiko ato, ndrysho çfarë të duash dhe pastaj ruaje kuizin.
        </Alert>
      );
    return (
      <QuizEditor
        key={result.nonce}
        initial={draft}
        validateOnMount={warnings.length > 0}
        notice={notice}
        onCancel={() => setResult(null)}
        saveLabel="Ruaj kuizin"
      />
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <Alert tone="error" title="Importimi dështoi">
          {error}
        </Alert>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-surface px-6 py-16 text-center transition-colors",
          dragging ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30" : "border-border-strong",
        )}
      >
        {parsing ? (
          <>
            <Loader2 className="h-9 w-9 animate-spin text-indigo-600" aria-hidden />
            <p className="mt-3 font-display text-lg font-semibold">Duke lexuar skedarin…</p>
          </>
        ) : (
          <>
            <div className="-rotate-6 rounded-2xl bg-indigo-600 p-4 text-white shadow-[0_5px_0_0_var(--color-indigo-800)]">
              <FileUp className="h-8 w-8" aria-hidden />
            </div>
            <p className="mt-5 font-display text-xl font-semibold">Tërhiq një skedar këtu</p>
            <p className="mt-1 text-muted">JSON, CSV ose Excel (.xlsx), deri në 5 MB</p>
            <Button className="mt-6" size="lg" onClick={() => inputRef.current?.click()}>
              Zgjidh skedarin
            </Button>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={`${ACCEPTED_EXTENSIONS.join(",")},application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`}
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
          aria-label="Skedari i kuizit"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-lg font-semibold">Shkarko një shabllon</h2>
          <p className="mt-1 text-muted">Fillo nga një skedar shembull me strukturën e duhur.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/templates/quiz-template.json" download className={buttonClasses("secondary", "sm")}>
              <FileJson className="h-4 w-4" aria-hidden /> JSON
            </a>
            <a href="/templates/quiz-template.csv" download className={buttonClasses("secondary", "sm")}>
              <FileText className="h-4 w-4" aria-hidden /> CSV
            </a>
            <Button
              variant="secondary"
              size="sm"
              loading={xlsxBusy}
              onClick={async () => {
                setXlsxBusy(true);
                try {
                  await downloadXlsxTemplate();
                } finally {
                  setXlsxBusy(false);
                }
              }}
            >
              {!xlsxBusy && <FileSpreadsheet className="h-4 w-4" aria-hidden />} Excel
            </Button>
          </div>
        </Card>

        <Card className="p-5 text-[14px]">
          <h2 className="text-lg font-semibold">Formati i skedarit</h2>
          <ul className="mt-2 space-y-1.5 text-muted">
            <li>
              <span className="font-bold text-fg">JSON:</span> një objekt me <code>title</code>, <code>description</code> dhe listën{" "}
              <code>questions</code>. Çdo pyetje ka <code>question</code>, <code>type</code>, <code>options</code> dhe{" "}
              <code>correct_answer</code>.
            </li>
            <li>
              <span className="font-bold text-fg">CSV / Excel:</span> rreshti i parë me kolonat <code>question</code>, <code>type</code>,{" "}
              <code>option_1</code> … <code>option_6</code> dhe <code>correct_answer</code>. Përdoret fleta e parë.
            </li>
            <li>
              <span className="font-bold text-fg">Llojet:</span> <code>multiple_choice</code> (2–6 përgjigje), <code>true_false</code>{" "}
              (pa përgjigje, mjafton <code>E vërtetë</code> / <code>E gabuar</code>) <code>short_answer</code> (me shkrim; përgjigjet që pranohen ndahen me <code>;</code>), <code>ordering</code> (renditje; përgjigjet shkruhen në radhën e saktë) ose <code>poll</code> (sondazh, pa përgjigje të saktë).
            </li>
            <li>
              <span className="font-bold text-fg">Opsionale:</span> <code>time_limit</code> (5–240 sekonda), <code>points</code>{" "}
              (<code>standard</code>, <code>double</code> ose <code>none</code>) dhe <code>image_url</code> (lidhje fotoje).
            </li>
            <li>
              <span className="font-bold text-fg">Përgjigja e saktë:</span> teksti i përgjigjes, një shkronjë (A–F) ose një numër (1–6).
            </li>
            <li>
              <span className="font-bold text-fg">Disa të sakta:</span> në JSON <code>{'"correct_answers": ["A", "C"]'}</code>, në CSV / Excel{" "}
              <code>A;C</code> ose <code>A|C</code>. Shto <code>select_all</code> (<code>po</code>) kur lojtarët duhet t&apos;i zgjedhin të gjitha.
            </li>
          </ul>
          <p className="mt-3 text-[13px] text-muted">Asgjë nuk ruhet pa e parë dhe pa klikuar Ruaj.</p>
        </Card>
      </div>
    </div>
  );
}
