"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Flag, Loader2, Plus, User, Users } from "lucide-react";
import { HostLiveButton } from "@/components/live/host-live-button";
import { QuestionPreviewList } from "@/components/quiz/question-preview-list";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { friendlyError } from "@/lib/errors";
import { LIBRARY_QUERY_KEY, levelLabel, subjectLabel, usesLabel } from "@/lib/library";
import { rowsToDraft } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import type { QuestionRow, QuizDraft } from "@/lib/types";

interface Preview {
  title: string;
  description: string;
  author: string;
  subject: string;
  level: string | null;
  mine: boolean;
  uses: number;
  my_copy: string | null;
  draft: QuizDraft;
}

/** One quiz from the library: read it, play it with a class, or keep a copy. */
export function LibraryQuiz({ id }: { id: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [reporting, setReporting] = useState(false);
  // The copy to play: made once, even if opening the game fails and is retried.
  const copyId = useRef<string | null>(null);

  const [query, setQuery] = useState("");
  useEffect(() => {
    try {
      setQuery(sessionStorage.getItem(LIBRARY_QUERY_KEY) ?? "");
    } catch {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return setError("Ky kuiz nuk u gjet.");
      const { data, error } = await createClient().rpc("public_quiz_preview", { p_quiz_id: id });
      if (cancelled) return;
      if (error) return setError(friendlyError(error));
      const p = data as Omit<Preview, "draft"> & { questions: QuestionRow[] };
      copyId.current = p.my_copy;
      setPreview({ ...p, draft: rowsToDraft(p, p.questions) });
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function makeCopy() {
    const { data, error } = await createClient().rpc("copy_public_quiz", { p_quiz_id: id });
    if (error) throw error;
    copyId.current = data as string;
    return data as string;
  }

  async function keep() {
    setCopying(true);
    setError(null);
    try {
      const copy = await makeCopy();
      router.push(`/quizzes?saved=${encodeURIComponent(copy)}`);
      router.refresh();
    } catch (e) {
      setError(friendlyError(e));
      setCopying(false);
    }
  }

  const back = <BackLink href={`/library${query}`}>Biblioteka publike</BackLink>;
  if (!preview)
    return (
      <>
        {back}
        {error ? (
          <Alert tone="error" className="mt-4">
            {error}
          </Alert>
        ) : (
          <div className="flex min-h-[40vh] items-center justify-center gap-2 text-muted" role="status">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Duke u ngarkuar…
          </div>
        )}
      </>
    );

  const count = preview.draft.questions.length;
  return (
    <>
      <PageHeader
        eyebrow={back}
        title={preview.title}
        description={preview.description || undefined}
        actions={
          <>
            {!preview.mine && (
              <Button variant="secondary" onClick={keep} loading={copying}>
                {!copying && <Plus className="h-4 w-4" aria-hidden />} Shto te kuizet e mia
              </Button>
            )}
            <HostLiveButton quizId={id} prepare={preview.mine ? undefined : async () => copyId.current ?? makeCopy()} variant="primary" size="md" />
          </>
        }
      />
      <div className="-mt-4 mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] font-bold text-muted">
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{subjectLabel(preview.subject)}</span>
        <span>{levelLabel(preview.level)}</span>
        <span>{count} pyetje</span>
        <span className="inline-flex items-center gap-1.5">
          <User className="h-4 w-4" aria-hidden /> {preview.author}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-4 w-4" aria-hidden /> {usesLabel(preview.uses)}
        </span>
      </div>
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      {preview.mine ? (
        <Alert tone="info" className="mb-4">
          Ky është kuizi yt. Kështu e shohin mësuesit e tjerë.
        </Alert>
      ) : (
        preview.my_copy && (
          <Alert tone="info" className="mb-4">
            E ke tashmë një kopje.{" "}
            <Link href={`/quizzes/${preview.my_copy}/edit`} className="font-bold underline">
              Hape kopjen time
            </Link>
            . “Nis lojën” përdor atë.
          </Alert>
        )
      )}
      <QuestionPreviewList questions={preview.draft.questions} />
      {!preview.mine && (
        <div className="mt-6 flex justify-center">
          <Button variant="ghost" size="sm" onClick={() => setReporting(true)}>
            <Flag className="h-4 w-4" aria-hidden /> Raporto këtë kuiz
          </Button>
        </div>
      )}
      {reporting && <ReportDialog id={id} title={preview.title} onClose={() => setReporting(false)} onDone={() => router.replace("/library")} />}
    </>
  );
}

function ReportDialog({ id, title, onClose, onDone }: { id: string; title: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("report_public_quiz", { p_quiz_id: id, p_reason: reason });
    if (error) {
      setBusy(false);
      return setError(friendlyError(error));
    }
    onDone();
  }

  return (
    <Modal
      title="Raporto kuizin"
      description={<>“{title}”</>}
      onClose={onClose}
      className="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Anulo
          </Button>
          <Button variant="danger" onClick={send} loading={busy}>
            Raporto
          </Button>
        </>
      }
    >
      {error && (
        <Alert tone="error" className="mb-3">
          {error}
        </Alert>
      )}
      <p className="text-[14.5px]">Raporto kuize me përmbajtje të papërshtatshme, gabime të rënda ose të dhëna personale. Nuk do ta shohësh më në bibliotekë.</p>
      <div className="mt-4">
        <Label htmlFor="report-reason">Çfarë nuk shkon? (opsionale)</Label>
        <Textarea id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </div>
    </Modal>
  );
}
