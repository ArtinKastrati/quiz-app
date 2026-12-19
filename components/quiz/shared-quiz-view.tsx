"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Library, Loader2, Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { friendlyError } from "@/lib/errors";
import { rowsToDraft } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import type { QuestionRow, QuizDraft } from "@/lib/types";
import { QuestionPreviewList } from "@/components/quiz/question-preview-list";

interface Preview {
  title: string;
  description: string;
  mine: boolean;
  draft: QuizDraft;
}

/** A quiz another teacher shared: preview it and add a copy to your quizzes. */
export function SharedQuizView({ token }: { token: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!/^[0-9a-f-]{36}$/i.test(token)) return setError("Kjo lidhje nuk punon. Kontrollo që e ke kopjuar të plotë.");
      const { data, error } = await createClient().rpc("shared_quiz_preview", { p_token: token });
      if (cancelled) return;
      if (error) return setError(friendlyError(error));
      const p = data as { title: string; description: string; mine: boolean; questions: QuestionRow[] };
      setPreview({ title: p.title, description: p.description, mine: p.mine, draft: rowsToDraft(p, p.questions) });
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function copy() {
    setCopying(true);
    setError(null);
    const { data, error } = await createClient().rpc("copy_shared_quiz", { p_token: token });
    if (error) {
      setCopying(false);
      return setError(friendlyError(error));
    }
    router.push(`/quizzes?saved=${encodeURIComponent(data as string)}`);
    router.refresh();
  }

  if (error && !preview) {
    return (
      <>
        <PageHeader title="Kuiz i ndarë" />
        <Alert tone="error">{error}</Alert>
        <LinkButton href="/quizzes" variant="secondary" className="mt-4">
          <Library className="h-4 w-4" aria-hidden /> Kuizet e mia
        </LinkButton>
      </>
    );
  }

  if (!preview) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-muted" role="status">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Duke u ngarkuar…
      </div>
    );
  }

  const count = preview.draft.questions.length;
  return (
    <>
      <PageHeader
        title={preview.title}
        description={`${preview.description ? `${preview.description} · ` : ""}${count} pyetje · ndarë nga një mësues`}
        actions={
          <Button onClick={copy} loading={copying}>
            {!copying && <Plus className="h-4 w-4" aria-hidden />} Shto te kuizet e mia
          </Button>
        }
      />
      {preview.mine && (
        <Alert tone="info" className="mb-4">
          Ky është kuizi yt. Kjo është faqja që shohin kolegët kur hapin lidhjen.
        </Alert>
      )}
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <QuestionPreviewList questions={preview.draft.questions} />
      <div className="mt-6 flex justify-end">
        <Button onClick={copy} loading={copying} size="lg">
          {!copying && <Plus className="h-4 w-4" aria-hidden />} Shto te kuizet e mia
        </Button>
      </div>
    </>
  );
}
