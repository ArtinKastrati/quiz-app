"use client";

import { useState } from "react";
import { Check, Copy, Link2, Link2Off } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

/** Turn a quiz's share link on or off, and copy it. */
export function ShareQuizDialog({
  quiz,
  onClose,
  onChange,
}: {
  quiz: { id: string; title: string; share_token: string | null };
  onClose: () => void;
  onChange: (token: string | null) => void;
}) {
  const [token, setToken] = useState(quiz.share_token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = token && typeof window !== "undefined" ? `${window.location.origin}/share/${token}` : "";

  async function setSharing(enabled: boolean) {
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("set_quiz_sharing", { p_quiz_id: quiz.id, p_enabled: enabled });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    const next = (data as string | null) ?? null;
    setToken(next);
    onChange(next);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Lidhja nuk u kopjua. Zgjidhe dhe kopjoje me dorë.");
    }
  }

  return (
    <Modal
      title="Ndaj me mësues të tjerë"
      description={<>“{quiz.title}”</>}
      onClose={onClose}
      className="max-w-lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Mbyll
        </Button>
      }
    >
      {error && (
        <Alert tone="error" className="mb-3">
          {error}
        </Alert>
      )}
      {token ? (
        <div className="space-y-4">
          <p className="text-[14.5px]">
            Kushdo mësues me llogari në Quizzo që e hap këtë lidhje mund të shtojë <b>një kopje</b> të kuizit te kuizet e veta. Kuizi yt nuk ndryshon.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Lidhja për ndarje"
              className="h-11 min-w-0 flex-1 rounded-xl border-2 border-border bg-surface-2 px-3 font-mono text-[13px]"
            />
            <Button onClick={copy}>
              {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? "U kopjua" : "Kopjo"}
            </Button>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setSharing(false)} loading={busy}>
            {!busy && <Link2Off className="h-4 w-4" aria-hidden />} Çaktivizo lidhjen
          </Button>
          <p className="text-[13px] text-muted">Pasi ta çaktivizosh, lidhja e vjetër nuk punon më. Kopjet që janë bërë tashmë mbeten.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-[14.5px]">
            Krijo një lidhje që t&apos;ia dërgosh një kolegu. Ai do të shohë pyetjet dhe mund të shtojë një kopje te kuizet e veta. Kuizi yt nuk ndryshon dhe askush tjetër nuk mund ta modifikojë.
          </p>
          <Button onClick={() => setSharing(true)} loading={busy}>
            {!busy && <Link2 className="h-4 w-4" aria-hidden />} Krijo lidhjen
          </Button>
        </div>
      )}
    </Modal>
  );
}
