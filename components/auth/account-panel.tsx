"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, LogOut, MonitorSmartphone } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/form";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

export function AccountPanel({ email, reset }: { email: string; reset: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState<"local" | "global" | null>(null);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const errs: Record<string, string> = {};
    if (password.length < 8) errs.password = "Fjalëkalimi duhet të ketë të paktën 8 karaktere.";
    if (confirm !== password) errs.confirm = "Fjalëkalimet nuk përputhen.";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setSaved(true);
      setPassword("");
      setConfirm("");
      if (reset) router.replace("/account");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  async function signOut(scope: "local" | "global") {
    setSigningOut(scope);
    try {
      await createClient().auth.signOut({ scope });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <Card className="p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <KeyRound className="h-5 w-5 text-indigo-600" aria-hidden /> {reset ? "Vendos një fjalëkalim të ri" : "Ndrysho fjalëkalimin"}
        </h2>
        {reset && !saved && (
          <p className="mt-1 text-[15px] text-muted">Hyre me lidhjen nga email-i. Zgjidh tani një fjalëkalim të ri për llogarinë.</p>
        )}
        <form onSubmit={changePassword} noValidate className="mt-5 max-w-md space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          {saved && <Alert tone="success">Fjalëkalimi u ndryshua.</Alert>}
          <div>
            <Label htmlFor="new-password">Fjalëkalimi i ri</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!fieldErrors.password}
              placeholder="Të paktën 8 karaktere"
              autoFocus={reset}
            />
            <FieldError>{fieldErrors.password}</FieldError>
          </div>
          <div>
            <Label htmlFor="confirm-password">Përsërit fjalëkalimin</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              invalid={!!fieldErrors.confirm}
            />
            <FieldError>{fieldErrors.confirm}</FieldError>
          </div>
          <Button type="submit" loading={saving}>
            Ruaj fjalëkalimin
          </Button>
        </form>
      </Card>

      <div className="space-y-6">
        <Card className="p-5">
          <p className="text-[13px] font-extrabold uppercase tracking-wide text-muted">Email-i</p>
          <p className="mt-1 break-all font-display text-lg font-semibold">{email}</p>
          <p className="mt-1 text-[13px] text-muted">Me këtë email hyn në Quizzo.</p>
        </Card>
        <Card className="p-5">
          <p className="text-[13px] font-extrabold uppercase tracking-wide text-muted">Seancat</p>
          <div className="mt-3 flex flex-col gap-2">
            <Button variant="secondary" onClick={() => signOut("local")} loading={signingOut === "local"} disabled={signingOut !== null}>
              {signingOut !== "local" && <LogOut className="h-4 w-4" aria-hidden />} Dil nga kjo pajisje
            </Button>
            <Button variant="secondary" onClick={() => signOut("global")} loading={signingOut === "global"} disabled={signingOut !== null}>
              {signingOut !== "global" && <MonitorSmartphone className="h-4 w-4" aria-hidden />} Dil nga të gjitha pajisjet
            </Button>
          </div>
          <p className="mt-2 text-[13px] text-muted">Përdore nëse ke hyrë në një kompjuter të shkollës dhe harrove të dalësh.</p>
        </Card>
      </div>
    </div>
  );
}
