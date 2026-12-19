"use client";

import Link from "next/link";
import { useState } from "react";
import { EyeOff, Globe } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { friendlyError } from "@/lib/errors";
import { LEVELS, SUBJECTS, type Publication } from "@/lib/library";
import { createClient } from "@/lib/supabase/client";

const NAME_KEY = "quizzo-author-name";
const savedName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
};

const selectClass = "h-11 w-full rounded-xl border-2 border-border bg-surface px-3 text-[15px] focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15";

/** Put a quiz in the public library, change its details, or take it out. */
export function PublishDialog({
  quiz,
  onClose,
  onChange,
}: {
  quiz: { id: string; title: string; publication: Publication | null };
  onClose: () => void;
  onChange: (publication: Publication | null) => void;
}) {
  const current = quiz.publication;
  const live = Boolean(current?.active);
  const [author, setAuthor] = useState(() => current?.author_name ?? savedName());
  const [subject, setSubject] = useState(current?.subject ?? "");
  const [level, setLevel] = useState(current?.level ?? "");
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const name = author.trim();
    if (name.length < 2) return setError("Shkruaj emrin që do të shohin mësuesit e tjerë.");
    if (!subject) return setError("Zgjidh lëndën, që kuizi të gjendet lehtë.");
    setBusy("save");
    const { error } = await createClient().rpc("publish_quiz", { p_quiz_id: quiz.id, p_author: name, p_subject: subject, p_level: level || null });
    setBusy(null);
    if (error) return setError(friendlyError(error));
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {}
    onChange({ active: true, author_name: name, subject, level: level || null, hidden: current?.hidden ?? false });
  }

  async function remove() {
    setError(null);
    setBusy("remove");
    const { error } = await createClient().rpc("unpublish_quiz", { p_quiz_id: quiz.id });
    setBusy(null);
    if (error) return setError(friendlyError(error));
    onChange(current ? { ...current, active: false } : null);
  }

  return (
    <Modal
      title={live ? "Kuiz publik" : "Bëje kuizin publik"}
      description={<>“{quiz.title}”</>}
      onClose={onClose}
      className="max-w-lg"
      footer={
        <>
          {live && (
            <Button variant="secondary" onClick={remove} loading={busy === "remove"} disabled={busy !== null} className="mr-auto">
              {busy !== "remove" && <EyeOff className="h-4 w-4" aria-hidden />} Hiqe nga biblioteka
            </Button>
          )}
          <Button type="submit" form="publish-form" loading={busy === "save"} disabled={busy !== null}>
            {busy !== "save" && <Globe className="h-4 w-4" aria-hidden />} {live ? "Ruaj" : "Publiko"}
          </Button>
        </>
      }
    >
      <form id="publish-form" onSubmit={publish} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        {live && current?.hidden ? (
          <Alert tone="error">Disa mësues e raportuan këtë kuiz, prandaj nuk shfaqet më në bibliotekë.</Alert>
        ) : live ? (
          <Alert tone="success">
            Ky kuiz është në bibliotekë.{" "}
            <Link href={`/library/${quiz.id}`} className="font-bold underline">
              Shiko si duket
            </Link>
          </Alert>
        ) : (
          <p className="text-[14.5px]">
            Çdo mësues me llogari do ta gjejë te <b>Biblioteka publike</b> dhe mund të përdorë një kopje me klasën e vet. Kuizi yt mbetet i yti: askush tjetër nuk mund ta ndryshojë.
          </p>
        )}
        <div>
          <Label htmlFor="publish-author">Emri yt në bibliotekë</Label>
          <Input id="publish-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={40} placeholder="p.sh. Mësuese Arta" autoComplete="name" />
          <p className="mt-1.5 text-[13px] text-muted">Email-i yt nuk shfaqet kurrë.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="publish-subject">Lënda</Label>
            <select id="publish-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={selectClass}>
              <option value="">Zgjidh…</option>
              {SUBJECTS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="publish-level">Klasa</Label>
            <select id="publish-level" value={level} onChange={(e) => setLevel(e.target.value)} className={selectClass}>
              <option value="">Për çdo klasë</option>
              {LEVELS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="rounded-xl bg-surface-2 px-4 py-3 text-[13.5px] text-muted">
          Shihen edhe përgjigjet e sakta, prandaj mos publiko një test që nuk e ke bërë ende. Sigurohu që nuk ka emra nxënësish. Ndryshimet që bën më vonë shfaqen vetvetiu.
        </p>
      </form>
    </Modal>
  );
}

/** Small "Publik" mark on the teacher's own quiz cards. */
export function PublicBadge({ publication, onClick }: { publication: Publication | null; onClick: () => void }) {
  if (!publication?.active) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        publication.hidden
          ? "inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[12px] font-bold text-red-800 dark:bg-red-950 dark:text-red-300"
          : "inline-flex items-center gap-1 rounded-full bg-lime-200 px-2 py-0.5 text-[12px] font-bold text-lime-950 dark:bg-lime-950 dark:text-lime-200"
      }
      title={publication.hidden ? "I hequr nga biblioteka pas raportimeve" : "Në bibliotekën publike"}
    >
      <Globe className="h-3 w-3" aria-hidden /> {publication.hidden ? "I fshehur" : "Publik"}
    </button>
  );
}
