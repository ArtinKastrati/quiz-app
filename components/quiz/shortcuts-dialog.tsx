"use client";

import { Modal } from "@/components/ui/modal";

const SHORTCUTS: [string[], string][] = [
  [["Ctrl", "S"], "Ruaj kuizin"],
  [["Ctrl", "Z"], "Zhbëj"],
  [["Ctrl", "Shift", "Z"], "Ribëj (edhe Ctrl + Y)"],
  [["Ctrl", "D"], "Dyfisho pyetjen"],
  [["Alt", "N"], "Pyetje e re e të njëjtit lloj"],
  [["Alt", "↑"], "Lëvize pyetjen lart"],
  [["Alt", "↓"], "Lëvize pyetjen poshtë"],
  [["Ctrl", "V"], "Ngjit një foto nga kujtesa"],
  [["?"], "Shfaq këtë listë"],
];

/** The builder's keyboard shortcuts. */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Shkurtoret e tastierës" description="Në Mac, përdor ⌘ në vend të Ctrl." onClose={onClose} className="max-w-md">
      <ul className="divide-y-2 divide-border">
        {SHORTCUTS.map(([keys, label]) => (
          <li key={label} className="flex items-center justify-between gap-4 py-2.5">
            <span className="text-[14.5px] font-semibold">{label}</span>
            <span className="flex shrink-0 items-center gap-1">
              {keys.map((k, i) => (
                <kbd key={i} className="min-w-7 rounded-lg border-2 border-b-4 border-border bg-surface-2 px-2 py-0.5 text-center font-mono text-[12.5px] font-bold">
                  {k}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
