"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

export const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

/** Add or remove a quiz's tags. `known` are tags used on other quizzes. */
export function TagsDialog({
  quiz,
  known,
  onClose,
  onSaved,
}: {
  quiz: { id: string; title: string; tags: string[] };
  known: string[];
  onClose: () => void;
  onSaved: (tags: string[]) => void;
}) {
  const [tags, setTags] = useState(quiz.tags);
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const has = (t: string) => tags.some((x) => x.toLowerCase() === t.toLowerCase());
  const suggestions = known.filter((t) => !has(t) && (!input.trim() || t.toLowerCase().includes(input.trim().toLowerCase()))).slice(0, 12);

  function add(raw: string) {
    const tag = raw.trim().replace(/\s+/g, " ").slice(0, MAX_TAG_LENGTH);
    if (!tag || has(tag)) return setInput("");
    if (tags.length >= MAX_TAGS) return setError(`Një kuiz mund të ketë deri në ${MAX_TAGS} etiketa.`);
    setTags([...tags, tag]);
    setInput("");
    setError(null);
  }

  async function save() {
    const final = input.trim() && !has(input.trim()) && tags.length < MAX_TAGS ? [...tags, input.trim().slice(0, MAX_TAG_LENGTH)] : tags;
    setSaving(true);
    setError(null);
    const { error } = await createClient().from("quizzes").update({ tags: final }).eq("id", quiz.id);
    setSaving(false);
    if (error) return setError(friendlyError(error));
    onSaved(final);
  }

  return (
    <Modal
      title="Etiketat"
      description={<>Organizo kuizet sipas lëndës, klasës ose temës. “{quiz.title}”</>}
      onClose={onClose}
      className="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Anulo
          </Button>
          <Button onClick={save} loading={saving}>
            Ruaj etiketat
          </Button>
        </>
      }
    >
      {error && (
        <Alert tone="error" className="mb-3">
          {error}
        </Alert>
      )}
      <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-2xl border-2 border-border bg-surface-2 p-2 focus-within:border-indigo-500">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-indigo-600 py-1 pl-3 pr-1.5 text-[13.5px] font-bold text-white">
            {t}
            <button type="button" onClick={() => setTags(tags.filter((x) => x !== t))} className="rounded-full p-0.5 hover:bg-white/20" aria-label={`Hiq etiketën ${t}`}>
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(input);
            } else if (e.key === "Backspace" && !input && tags.length) {
              setTags(tags.slice(0, -1));
            }
          }}
          placeholder={tags.length ? "Shto edhe një…" : "p.sh. Matematikë, Klasa 5"}
          aria-label="Etiketë e re"
          maxLength={MAX_TAG_LENGTH}
          autoFocus
          className="h-8 min-w-32 flex-1 bg-transparent px-1 text-[14.5px] focus:outline-none"
        />
      </div>
      <p className="mt-1.5 text-[12.5px] text-muted">Shtyp Enter pas çdo etikete. Deri në {MAX_TAGS}.</p>
      {suggestions.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[13px] font-bold text-muted">Etiketat e tua</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => add(t)}
                className="inline-flex items-center gap-1 rounded-full border-2 border-border px-2.5 py-0.5 text-[13px] font-bold text-muted hover:border-indigo-400 hover:text-fg"
              >
                <Plus className="h-3 w-3" aria-hidden /> {t}
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
