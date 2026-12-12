"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

/** A modal dialog, open while mounted. Escape or a click outside closes it. */
export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto flex max-h-[min(44rem,calc(100dvh-2rem))] w-[calc(100%-2rem)] max-w-2xl flex-col rounded-3xl border-2 border-border bg-surface p-0 text-fg shadow-raised backdrop:bg-indigo-950/50 backdrop:backdrop-blur-sm open:flex",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b-2 border-border px-6 py-4">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          {description && <div className="mt-1 text-[14px] text-muted">{description}</div>}
        </div>
        <button type="button" onClick={onClose} className="rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Mbyll">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-border px-6 py-4">{footer}</div>}
    </dialog>
  );
}
