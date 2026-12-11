"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Plus, Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Input, Label, Textarea } from "@/components/ui/form";
import { friendlyError } from "@/lib/errors";
import { draftToPayload, emptyQuestion, validateDraft } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import type { QuestionDraft, QuizDraft } from "@/lib/types";
import { QuestionEditor } from "./question-editor";

interface Props {
  initial: QuizDraft;
  /** Existing quiz id when editing; omitted when creating or importing. */
  quizId?: string;
  saveLabel?: string;
  /** Show validation errors immediately (used for imported quizzes). */
  validateOnMount?: boolean;
  onCancel?: () => void;
}

export function QuizEditor({ initial, quizId, saveLabel = "Save quiz", validateOnMount = false, onCancel }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<QuizDraft>(initial);
  const [showErrors, setShowErrors] = useState(validateOnMount);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const validation = useMemo(() => validateDraft(draft), [draft]);
  const invalidCount = Object.keys(validation.questionErrors).length;

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function update(fn: (d: QuizDraft) => QuizDraft) {
    setDraft(fn);
    setDirty(true);
  }

  function updateQuestion(index: number, q: QuestionDraft) {
    update((d) => ({ ...d, questions: d.questions.map((old, i) => (i === index ? q : old)) }));
  }

  function removeQuestion(index: number) {
    update((d) => ({ ...d, questions: d.questions.filter((_, i) => i !== index) }));
  }

  function moveQuestion(index: number, dir: -1 | 1) {
    update((d) => {
      const target = index + dir;
      if (target < 0 || target >= d.questions.length) return d;
      const questions = [...d.questions];
      [questions[index], questions[target]] = [questions[target], questions[index]];
      return { ...d, questions };
    });
  }

  function addQuestion() {
    const lastType = draft.questions.at(-1)?.type ?? "multiple_choice";
    update((d) => ({ ...d, questions: [...d.questions, emptyQuestion(lastType)] }));
    requestAnimationFrame(() => {
      document.getElementById(`question-${draft.questions.length}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  async function save() {
    setShowErrors(true);
    setSaveError(null);

    if (!validation.valid) {
      if (validation.quizErrors.length) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const first = Number(Object.keys(validation.questionErrors)[0]);
        document.getElementById(`question-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    setSaving(true);
    let data: unknown = null;
    let error: unknown = null;
    try {
      const res = await createClient().rpc("save_quiz", {
        p_quiz_id: quizId ?? null,
        p_title: draft.title.trim(),
        p_description: draft.description.trim(),
        p_questions: draftToPayload(draft),
      });
      data = res.data;
      error = res.error;
    } catch (e) {
      error = e;
    }

    if (error) {
      setSaving(false);
      setSaveError(friendlyError(error, "Could not save the quiz. Please try again."));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setDirty(false);
    const id = (data as string) ?? quizId;
    router.push(`/quizzes?saved=${encodeURIComponent(id)}`);
    router.refresh();
  }

  return (
    <div className="space-y-6 pb-24">
      {showErrors && validation.quizErrors.length > 0 && (
        <Alert tone="error" title="Please fix the following">
          <ul className="list-inside list-disc">
            {validation.quizErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
      {saveError && <Alert tone="error" title="Save failed">{saveError}</Alert>}

      <Card className="space-y-5 p-4 sm:p-6">
        <div>
          <Label htmlFor="quiz-title">Title</Label>
          <Input
            id="quiz-title"
            value={draft.title}
            onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
            placeholder="e.g. World Capitals"
            maxLength={200}
            invalid={showErrors && !draft.title.trim()}
          />
          <FieldError>{showErrors && !draft.title.trim() ? "Quiz title is required." : null}</FieldError>
        </div>
        <div>
          <Label htmlFor="quiz-description">
            Description <span className="font-normal text-muted">(optional)</span>
          </Label>
          <Textarea
            id="quiz-description"
            value={draft.description}
            onChange={(e) => update((d) => ({ ...d, description: e.target.value }))}
            placeholder="What is this quiz about?"
            maxLength={2000}
            rows={2}
          />
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold tracking-tight">
          Questions <span className="ml-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-inset ring-border">{draft.questions.length}</span>
        </h2>
      </div>

      <div className="space-y-4">
        {draft.questions.map((q, i) => (
          <QuestionEditor
            key={q.key}
            question={q}
            index={i}
            total={draft.questions.length}
            errors={showErrors ? validation.questionErrors[i] : undefined}
            onChange={(nq) => updateQuestion(i, nq)}
            onRemove={() => removeQuestion(i)}
            onMove={(dir) => moveQuestion(i, dir)}
          />
        ))}
      </div>

      <Button variant="secondary" onClick={addQuestion} className="h-11 w-full border-dashed shadow-none hover:border-indigo-300 hover:text-indigo-600 dark:hover:border-indigo-800 dark:hover:text-indigo-400">
        <Plus className="h-4 w-4" aria-hidden /> Add question
      </Button>

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/90 shadow-[0_-4px_12px_-6px_rgb(16_24_40/0.08)] backdrop-blur-md lg:left-64">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <p className="hidden text-sm text-muted sm:block">
            {showErrors && invalidCount > 0
              ? `${invalidCount} ${invalidCount === 1 ? "question needs" : "questions need"} attention`
              : `${draft.questions.length} ${draft.questions.length === 1 ? "question" : "questions"}`}
          </p>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" onClick={onCancel ?? (() => router.back())} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving}>
              {!saving && <Save className="h-4 w-4" aria-hidden />}
              {saveLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
