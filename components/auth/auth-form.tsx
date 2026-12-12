"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { safeNext } from "@/lib/safe-redirect";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(params.get("error"));
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  function validate() {
    const errs: Record<string, string> = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = "Shkruaj një email të vlefshëm.";
    if (isRegister) {
      if (password.length < 8) errs.password = "Fjalëkalimi duhet të ketë të paktën 8 karaktere.";
      if (confirm !== password) errs.confirm = "Fjalëkalimet nuk përputhen.";
    } else if (!password) {
      errs.password = "Shkruaj fjalëkalimin.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!validate()) return;

    setLoading(true);
    try {
      const supabase = createClient();
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
        });
        if (error) throw error;
        if (!data.session) {
          // Email confirmation is enabled in Supabase.
          setNotice("Llogaria u krijua! Hap email-in, kliko lidhjen e konfirmimit dhe pastaj hyr.");
          setPassword("");
          setConfirm("");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-4xl font-bold">{isRegister ? "Krijo llogarinë" : "Mirë se u ktheve!"}</h1>
      <p className="mt-2 text-[16px] text-muted">
        {isRegister ? "Fillo të krijosh dhe të luash kuize me klasën." : "Hyr për të menaxhuar kuizet e tua."}
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        {error && <Alert tone="error">{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}

        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!fieldErrors.email}
            placeholder="emri@shembull.com"
          />
          <FieldError>{fieldErrors.email}</FieldError>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor="password">Fjalëkalimi</Label>
            {!isRegister && (
              <Link href="/forgot-password" className="text-[14px] font-bold text-indigo-600 hover:underline dark:text-indigo-400">
                Harrove fjalëkalimin?
              </Link>
            )}
          </div>
          <Input
            id="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!fieldErrors.password}
            placeholder={isRegister ? "Të paktën 8 karaktere" : undefined}
          />
          <FieldError>{fieldErrors.password}</FieldError>
        </div>

        {isRegister && (
          <div>
            <Label htmlFor="confirm">Përsërit fjalëkalimin</Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              invalid={!!fieldErrors.confirm}
            />
            <FieldError>{fieldErrors.confirm}</FieldError>
          </div>
        )}

        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {isRegister ? "Krijo llogarinë" : "Hyr"}
        </Button>
      </form>

      <p className="mt-8 text-center text-[15px] text-muted">
        {isRegister ? "Ke llogari? " : "Nuk ke llogari? "}
        <Link
          href={`${isRegister ? "/login" : "/register"}${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          {isRegister ? "Hyr" : "Krijo një falas"}
        </Link>
      </p>
      <div className="mt-6 rounded-2xl border-2 border-border bg-surface px-4 py-3.5 text-center text-[15px] shadow-card">
        <span className="text-muted">Je nxënës? </span>
        <Link href="/join" className="font-bold text-indigo-600 hover:underline dark:text-indigo-400">
          Shkruaj kodin e lojës
        </Link>
      </div>
    </div>
  );
}
