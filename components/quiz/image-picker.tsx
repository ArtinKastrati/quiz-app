"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Link2, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { isImageUrl } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "quiz-images";
const MAX_SIDE = 1600;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/**
 * Shrinks a photo so it loads fast on the big screen and on phones.
 * GIFs are kept as they are so animations still play.
 */
async function prepareImage(file: File): Promise<{ blob: Blob; ext: string; type: string }> {
  if (file.type === "image/gif") return { blob: file, ext: "gif", type: file.type };
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp", type: "image/webp" };
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("Fotoja nuk u përpunua.");
  return { blob: jpeg, ext: "jpg", type: "image/jpeg" };
}

/** Upload a picture from the computer or phone, drop it, paste it, or paste a link. */
export function ImagePicker({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showLink, setShowLink] = useState(false);

  const image = value.trim();
  const valid = image && isImageUrl(image);

  // Ctrl+V with a picture on the clipboard adds it to this question.
  const uploadRef = useRef(upload);
  uploadRef.current = upload;
  useEffect(() => {
    if (valid) return;
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (!file) return;
      e.preventDefault();
      void uploadRef.current(file);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [valid]);

  async function upload(file: File) {
    setError(null);
    if (!TYPES.includes(file.type)) {
      setError("Zgjidh një foto PNG, JPG, WEBP ose GIF.");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Seanca ka skaduar. Hyr përsëri në llogari.");
      const { blob, ext, type } = await prepareImage(file);
      if (blob.size > MAX_BYTES) throw new Error("Fotoja është më e madhe se 5 MB.");
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: "31536000" });
      if (error) throw error;
      onChange(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(
        /bucket not found/i.test(message)
          ? "Ngarkimi i fotove nuk është aktivizuar ende. Ekzekuto migrimin 0006 në Supabase, ose ngjit një lidhje."
          : /row-level security|unauthorized|403/i.test(message)
            ? "Nuk ke leje të ngarkosh foto. Ekzekuto migrimin 0006 në Supabase."
            : /failed to fetch|network/i.test(message)
              ? "Nuk u lidh me serverin. Kontrollo internetin dhe provo përsëri."
              : message || "Fotoja nuk u ngarkua.",
      );
    } finally {
      setUploading(false);
    }
  }

  function takeFile(files: FileList | null | undefined) {
    const file = files?.[0];
    if (file) void upload(file);
  }

  if (valid) {
    return (
      <div className="group relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt=""
          referrerPolicy="no-referrer"
          className="max-h-56 rounded-2xl border-2 border-border bg-surface object-contain shadow-card"
        />
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-2 top-2 rounded-xl bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"
          aria-label="Hiq foton"
          title="Hiq foton"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        takeFile(e.dataTransfer.files);
      }}
      className={cn(
        "flex w-full max-w-md flex-col items-center gap-2 rounded-3xl border-2 border-dashed bg-surface/60 px-5 py-5 text-center transition-colors",
        dragging ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-border-strong",
      )}
    >
      {uploading ? (
        <>
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" aria-hidden />
          <p className="text-[14px] font-bold">Duke ngarkuar foton…</p>
        </>
      ) : (
        <>
          <ImageIcon className="h-7 w-7 text-muted" aria-hidden />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden /> Ngarko foto
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowLink((s) => !s)} aria-expanded={showLink}>
              <Link2 className="h-4 w-4" aria-hidden /> Ngjit lidhje
            </Button>
          </div>
          {showLink && (
            <input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="https://…"
              aria-label="Lidhja e fotos"
              maxLength={2000}
              autoFocus
              className={cn(
                "h-10 w-full rounded-xl border-2 bg-surface px-3 text-center text-[14px] focus:border-indigo-500 focus:outline-none",
                image && !valid ? "border-red-400" : "border-border",
              )}
            />
          )}
          <p className="text-[13px] text-muted">Opsionale. Mund ta tërheqësh foton këtu ose ta ngjitësh me Ctrl+V.</p>
        </>
      )}
      {error && <p className="text-[13px] font-semibold text-red-600 dark:text-red-400">{error}</p>}
      <input
        ref={fileRef}
        type="file"
        accept={TYPES.join(",")}
        className="hidden"
        aria-label="Zgjidh foton"
        onChange={(e) => {
          takeFile(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
