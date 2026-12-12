"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/form";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setFieldError("Shkruaj një email të vlefshëm.");
      return;
    }
    setFieldError(null);
    setLoading(true);
    try {
      const next = encodeURIComponent("/account?reset=1");
      const { error } = await createClient().auth.resetPasswordForEmail(value, {
        redirectTo: `${window.location.origin}/auth/callback?next=${next}`,
      });
      if (error) throw error;
      setSentTo(value);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <div>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-300 text-ink">
          <MailCheck className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="mt-5 text-4xl font-bold">Kontrollo email-in</h1>
        <p className="mt-3 text-[16px] text-muted">
          Nëse ekziston një llogari për <span className="font-bold text-fg">{sentTo}</span>, do të marrësh një lidhje për të vendosur një
          fjalëkalim të ri. Lidhja skadon pas pak kohe.
        </p>
        <p className="mt-6 text-[15px] text-muted">
          Nuk erdhi? Shiko te dosja Spam ose{" "}
          <button type="button" onClick={() => setSentTo(null)} className="font-bold text-indigo-600 hover:underline dark:text-indigo-400">
            provo përsëri
          </button>
          .
        </p>
        <Link href="/login" className="mt-8 inline-flex items-center gap-1.5 font-bold text-indigo-600 hover:underline dark:text-indigo-400">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Kthehu te hyrja
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-bold">Harrove fjalëkalimin?</h1>
      <p className="mt-2 text-[16px] text-muted">Shkruaj email-in e llogarisë dhe do të të dërgojmë një lidhje për ta ndryshuar.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        {error && <Alert tone="error">{error}</Alert>}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!fieldError}
            placeholder="emri@shembull.com"
          />
          <FieldError>{fieldError}</FieldError>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Dërgo lidhjen
        </Button>
      </form>

      <Link href="/login" className="mt-8 inline-flex items-center gap-1.5 font-bold text-indigo-600 hover:underline dark:text-indigo-400">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Kthehu te hyrja
      </Link>
    </div>
  );
}
