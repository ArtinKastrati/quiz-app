"use client";

import { useRef, useState } from "react";
import { Download, FileJson, FileSpreadsheet, FileText, FileUp, Loader2, RefreshCw } from "lucide-react";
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
        e instanceof ImportError
          ? e.message
          : "The file could not be read. Make sure it is a valid JSON, CSV or Excel (.xlsx) file.",
      );
    } finally {
      setParsing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function reset() {
    setResult(null);
    setError(null);
  }

  if (result) {
    const { draft, warnings, format, fileName } = result;
    return (
      <div className="space-y-6">
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <FileUp className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">{fileName}</p>
              <p className="text-sm text-muted">
                {FORMAT_LABEL[format]} · {draft.questions.length} {draft.questions.length === 1 ? "question" : "questions"} found.
                Review and edit below, then save.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={reset}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Choose another file
          </Button>
        </Card>

        {warnings.length > 0 && (
          <Alert tone="warning" title={`${warnings.length} ${warnings.length === 1 ? "issue needs" : "issues need"} your attention`}>
            <ul className="max-h-48 list-inside list-disc overflow-y-auto">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </Alert>
        )}

        <QuizEditor key={result.nonce} initial={draft} validateOnMount={warnings.length > 0} onCancel={reset} saveLabel="Save quiz" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <Alert tone="error" title="Import failed">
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
          "flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-surface px-6 py-14 text-center transition-colors",
          dragging ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20" : "border-border",
        )}
      >
        {parsing ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden />
            <p className="mt-3 font-medium">Reading file…</p>
          </>
        ) : (
          <>
            <div className="rounded-full bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <FileUp className="h-6 w-6" aria-hidden />
            </div>
            <p className="mt-3 font-medium">Drag and drop a file here</p>
            <p className="mt-1 text-sm text-muted">JSON, CSV or Excel (.xlsx), up to 5 MB</p>
            <Button className="mt-5" onClick={() => inputRef.current?.click()}>
              Choose file
            </Button>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={`${ACCEPTED_EXTENSIONS.join(",")},application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`}
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
          aria-label="Quiz file"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Download a template</h2>
          <p className="mt-1 text-sm text-muted">Start from a sample file with the expected structure.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/templates/quiz-template.json" download className={buttonClasses("secondary", "sm")}>
              <FileJson className="h-4 w-4" aria-hidden /> JSON template
            </a>
            <a href="/templates/quiz-template.csv" download className={buttonClasses("secondary", "sm")}>
              <FileText className="h-4 w-4" aria-hidden /> CSV template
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
              {!xlsxBusy && <FileSpreadsheet className="h-4 w-4" aria-hidden />} Excel template
            </Button>
          </div>
        </Card>

        <Card className="p-5 text-sm">
          <h2 className="font-semibold">File format</h2>
          <ul className="mt-2 space-y-1.5 text-muted">
            <li>
              <span className="font-medium text-fg">JSON:</span> an object with <code>title</code>, <code>description</code> and a{" "}
              <code>questions</code> array. Each question has <code>question</code>, <code>type</code>, <code>options</code> and{" "}
              <code>correct_answer</code>.
            </li>
            <li>
              <span className="font-medium text-fg">CSV / Excel:</span> a header row with <code>question</code>, <code>type</code>,{" "}
              <code>option_1</code> … <code>option_6</code> and <code>correct_answer</code>. The first sheet is used.
            </li>
            <li>
              <span className="font-medium text-fg">Types:</span> <code>multiple_choice</code> (2–6 options) or <code>true_false</code>{" "}
              (options not needed).
            </li>
            <li>
              <span className="font-medium text-fg">Optional:</span> <code>time_limit</code> (5–240 seconds),{" "}
              <code>points</code> (<code>standard</code>, <code>double</code> or <code>none</code>) and <code>image_url</code> (a web
              link to a picture).
            </li>
            <li>
              <span className="font-medium text-fg">Correct answer:</span> the option text, a letter (A–F) or a number (1–6). For
              true/false use True or False.
            </li>
          </ul>
          <p className="mt-3 inline-flex items-center gap-1 text-xs text-muted">
            <Download className="h-3.5 w-3.5" aria-hidden /> Nothing is saved until you review the preview and click Save.
          </p>
        </Card>
      </div>
    </div>
  );
}
