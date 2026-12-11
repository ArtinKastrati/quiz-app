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
    if (!EMAIL_RE.test(email.trim())) errs.email = "Enter a valid email address.";
    if (isRegister) {
      if (password.length < 8) errs.password = "Password must be at least 8 characters.";
      if (confirm !== password) errs.confirm = "Passwords do not match.";
    } else if (!password) {
      errs.password = "Enter your password.";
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
          setNotice("Account created. Check your inbox and click the confirmation link, then sign in.");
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
      <h1 className="text-2xl font-semibold tracking-tight">{isRegister ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-[15px] text-muted">
        {isRegister ? "Start building, importing and hosting quizzes." : "Sign in to manage your quizzes."}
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
            placeholder="you@example.com"
          />
          <FieldError>{fieldErrors.email}</FieldError>
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!fieldErrors.password}
            placeholder={isRegister ? "At least 8 characters" : undefined}
          />
          <FieldError>{fieldErrors.password}</FieldError>
        </div>

        {isRegister && (
          <div>
            <Label htmlFor="confirm">Confirm password</Label>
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
          {isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        {isRegister ? "Already have an account? " : "Don't have an account? "}
        <Link
          href={`${isRegister ? "/login" : "/register"}${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          {isRegister ? "Sign in" : "Create one"}
        </Link>
      </p>
      <div className="mt-6 rounded-xl border border-border bg-surface px-4 py-3 text-center text-sm shadow-card">
        <span className="text-muted">Joining a game as a player? </span>
        <Link href="/join" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          Enter a game code
        </Link>
      </div>
    </div>
  );
}
