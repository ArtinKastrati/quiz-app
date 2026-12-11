"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { friendlyError } from "@/lib/errors";
import { saveCredentials } from "@/lib/live";
import { createClient } from "@/lib/supabase/client";

const inputClass =
  "h-14 w-full rounded-xl border-2 border-border bg-surface px-4 text-center text-xl font-semibold text-fg placeholder:font-normal placeholder:text-muted/70 focus:border-indigo-500 focus:outline-none";

export function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState((params.get("code") ?? "").replace(/\D/g, "").slice(0, 6));
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError("The game code has 6 digits.");
    if (!nickname.trim()) return setError("Please enter a nickname.");

    setLoading(true);
    try {
      const { data, error } = await createClient().rpc("join_game", { p_code: code, p_nickname: nickname.trim() });
      if (error) throw error;
      const joined = data as { game_id: string; player_id: string; token: string; nickname: string };
      saveCredentials(joined.game_id, { player_id: joined.player_id, token: joined.token, nickname: joined.nickname });
      // Let the host screen know straight away.
      const supabase = createClient();
      const channel = supabase.channel(`live:${joined.game_id}`);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          channel.send({ type: "broadcast", event: "sync", payload: {} }).finally(() => supabase.removeChannel(channel));
        }
      });
      router.push(`/live/play/${joined.game_id}`);
    } catch (err) {
      setError(friendlyError(err));
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Brand href="/join" />
      </div>
      <form onSubmit={onSubmit} noValidate className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-center text-2xl font-semibold tracking-tight">Join a game</h1>
        {error && <Alert tone="error">{error}</Alert>}
        <div>
          <label htmlFor="code" className="mb-1.5 block text-sm font-medium">
            Game code
          </label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="off"
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={`${inputClass} font-mono tracking-[0.3em]`}
            autoFocus={!code}
          />
        </div>
        <div>
          <label htmlFor="nickname" className="mb-1.5 block text-sm font-medium">
            Nickname
          </label>
          <input
            id="nickname"
            autoComplete="off"
            maxLength={20}
            placeholder="Your name"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className={inputClass}
            autoFocus={!!code}
          />
        </div>
        <Button type="submit" size="lg" className="h-14 w-full text-lg" loading={loading}>
          Join
        </Button>
        <p className="text-center text-xs text-muted">No account needed.</p>
      </form>
    </main>
  );
}
