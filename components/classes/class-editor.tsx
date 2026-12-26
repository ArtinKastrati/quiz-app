"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { friendlyError } from "@/lib/errors";
import { parseNames } from "@/lib/gradebook";
import { createClient } from "@/lib/supabase/client";

interface Row {
  key: number;
  id: string | null;
  name: string;
}

/** Create a class, or change its name and students. */
export function ClassEditor({
  initial,
  onClose,
}: {
  initial?: { id: string; name: string; students: { id: string; name: string }[] };
  onClose: () => void;
}) {
  const router = useRouter();
  const nextKey = useRef(0);
  const row = (name = "", id: string | null = null): Row => ({ key: nextKey.current++, id, name });
  const [name, setName] = useState(initial?.name ?? "");
  const [rows, setRows] = useState<Row[]>(() => [...(initial?.students ?? []).map((s) => row(s.name, s.id)), row()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The row to type in next, once it is on the page.
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (focusKey !== null) list.current?.querySelector<HTMLInputElement>(`[data-key="${focusKey}"]`)?.focus();
  }, [focusKey]);

  const count = rows.filter((r) => r.name.trim()).length;
  const removed = (initial?.students ?? []).filter((s) => !rows.some((r) => r.id === s.id && r.name.trim())).length;

  function insertAfter(index: number, names: string[]) {
    const added = names.map((n) => row(n));
    setRows((all) => [...all.slice(0, index + 1), ...added, ...all.slice(index + 1)]);
    setFocusKey(added[added.length - 1].key);
  }

  async function save() {
    setError(null);
    if (!name.trim()) return setError("Shkruaj emrin e klasës.");
    if (!count) return setError("Shto të paktën një nxënës.");
    setSaving(true);
    const { data, error } = await createClient().rpc("save_class", {
      p_class_id: initial?.id ?? null,
      p_name: name.trim(),
      p_students: rows.filter((r) => r.name.trim()).map(({ id, name }) => ({ id, name: name.trim() })),
    });
    if (error) {
      setSaving(false);
      return setError(friendlyError(error, "Klasa nuk u ruajt."));
    }
    if (initial) {
      router.refresh();
      onClose();
    } else router.push(`/classes/${data as string}`);
  }

  return (
    <Modal
      title={initial ? "Ndrysho klasën" : "Klasë e re"}
      description="Shkruaj një nxënës në çdo rresht, ose ngjite listën e gatshme nga Word a Excel."
      onClose={onClose}
      className="max-w-lg"
      footer={
        <>
          <span className="mr-auto text-[14px] font-bold text-muted">{count} nxënës</span>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Anulo
          </Button>
          <Button onClick={save} loading={saving}>
            Ruaj klasën
          </Button>
        </>
      }
    >
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <Label htmlFor="class-name">Emri i klasës</Label>
      <Input id="class-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="p.sh. 7/2 Informatikë" maxLength={60} autoFocus={!initial} />

      <p className="mb-1.5 mt-5 text-[14px] font-bold">Nxënësit</p>
      <ol ref={list} className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-right text-[13px] font-bold tabular-nums text-muted">{i + 1}</span>
            <Input
              data-key={r.key}
              value={r.name}
              aria-label={`Nxënësi ${i + 1}`}
              placeholder="Emri dhe mbiemri"
              maxLength={40}
              onChange={(e) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, name: e.target.value } : x)))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                insertAfter(i, [""]);
              }}
              onPaste={(e) => {
                const names = parseNames(e.clipboardData.getData("text"));
                if (names.length < 2) return;
                e.preventDefault();
                // The first name goes into this row if it is still empty.
                if (r.name.trim()) return insertAfter(i, names);
                setRows((all) => all.map((x) => (x.key === r.key ? { ...x, name: names[0] } : x)));
                insertAfter(i, names.slice(1));
              }}
            />
            <button
              type="button"
              onClick={() => setRows((all) => (all.length > 1 ? all.filter((x) => x.key !== r.key) : [row()]))}
              className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg"
              aria-label={`Hiq nxënësin ${i + 1}`}
              title="Hiq nxënësin"
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="sm" className="ml-8 mt-3" onClick={() => insertAfter(rows.length - 1, [""])}>
        <Plus className="h-4 w-4" aria-hidden /> Shto nxënës
      </Button>
      {removed > 0 && (
        <Alert tone="warning" className="mt-4">
          {removed === 1 ? "Një nxënës do të hiqet" : `${removed} nxënës do të hiqen`} nga klasa bashkë me notat te libri i notave. Raportet e lojërave mbeten.
        </Alert>
      )}
      <p className="mt-4 text-[13px] text-muted">Kush ka kodin e një loje të kësaj klase i sheh emrat kur hyn, prandaj mund të shkruash edhe vetëm emrin dhe shkronjën e parë të mbiemrit.</p>
    </Modal>
  );
}
