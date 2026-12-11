"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarClock, Dices, Lock } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { friendlyError } from "@/lib/errors";
import { clearCredentials, loadCredentials, randomNickname, saveCredentials, type GameMode } from "@/lib/live";
import { createClient } from "@/lib/supabase/client";

const inputClass =
  "h-14 w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 text-center text-xl font-semibold text-white placeholder:font-normal placeholder:text-muted/60 transition focus:border-indigo-400 focus:bg-white/[0.08] focus:outline-none focus:ring-4 focus:ring-indigo-500/20";

interface FoundGame {
  game_id: string;
  quiz_title: string;
  mode: GameMode;
  locked: boolean;
}

/** Tell the host screen straight away that something changed. */
function pingGame(gameId: string) {
  const supabase = createClient();
  const channel = supabase.channel(`live:${gameId}`);
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      channel.send({ type: "broadcast", event: "sync", payload: {} }).finally(() => supabase.removeChannel(channel));
    }
  });
}

export function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialCode = (params.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  const [code, setCode] = useState(initialCode);
  const [found, setFound] = useState<FoundGame | null>(null);
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoLooked = useRef(false);

  const lookup = useCallback(
    async (value: string) => {
      setError(null);
      if (!/^\d{6}$/.test(value)) return setError("The game code has 6 digits.");
      setLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("find_game", { p_code: value });
        if (error) throw error;
        const game = data as FoundGame;

        // Already joined on this device? Go straight back in.
        const creds = loadCredentials(game.game_id);
        if (creds) {
          const state = await supabase.rpc("player_state", { p_player_id: creds.player_id, p_token: creds.token });
          if (!state.error) {
            router.push(`/live/play/${game.game_id}`);
            return;
          }
          clearCredentials(game.game_id);
        }

        if (game.locked) {
          setLoading(false);
          return setError("The host has locked this game. Ask them to unlock it.");
        }
        setFound(game);
        setLoading(false);
      } catch (err) {
        setError(friendlyError(err));
        setLoading(false);
      }
    },
    [router],
  );

  // Opened from a QR code or link with ?code=…: skip straight to the nickname.
  useEffect(() => {
    if (initialCode.length === 6 && !autoLooked.current) {
      autoLooked.current = true;
      lookup(initialCode);
    }
  }, [initialCode, lookup]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nickname.trim()) return setError("Please enter a nickname.");
    setLoading(true);
    try {
      const { data, error } = await createClient().rpc("join_game", { p_code: code, p_nickname: nickname.trim() });
      if (error) throw error;
      const joined = data as { game_id: string; player_id: string; token: string; nickname: string };
      saveCredentials(joined.game_id, { player_id: joined.player_id, token: joined.token, nickname: joined.nickname });
      pingGame(joined.game_id);
      router.push(`/live/play/${joined.game_id}`);
    } catch (err) {
      setError(friendlyError(err));
      setLoading(false);
    }
  }

  return (
    <Stage>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="mb-10">
          <Brand href="/" />
        </div>

        {!found ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(code);
            }}
            noValidate
            className="w-full max-w-sm space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-8"
          >
            <div className="text-center">
              <h1 className="text-2xl font-semibold tracking-tight text-white">Join a game</h1>
              <p className="mt-1.5 text-sm text-muted">Enter the code on the host&apos;s screen.</p>
            </div>
            {error && (
              <Alert tone="error">
                {/locked/i.test(error) && <Lock className="mr-1 inline h-4 w-4 align-[-2px]" aria-hidden />}
                {error}
              </Alert>
            )}
            <div>
              <label htmlFor="code" className="mb-1.5 block text-[13px] font-medium text-muted">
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
                autoFocus
              />
            </div>
            <Button type="submit" size="lg" className="h-14 w-full text-lg" loading={loading}>
              Enter
            </Button>
            <p className="text-center text-xs text-muted">No account needed.</p>
          </form>
        ) : (
          <form
            onSubmit={join}
            noValidate
            className="w-full max-w-sm space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-8"
          >
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Game {code}</p>
              <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-white">{found.quiz_title}</h1>
              {found.mode === "challenge" && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Play at your own pace
                </p>
              )}
            </div>
            {error && <Alert tone="error">{error}</Alert>}
            <div>
              <label htmlFor="nickname" className="mb-1.5 block text-[13px] font-medium text-muted">
                Nickname
              </label>
              <div className="relative">
                <input
                  id="nickname"
                  autoComplete="off"
                  maxLength={20}
                  placeholder="Your name"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className={`${inputClass} pr-12`}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setNickname(randomNickname())}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-muted transition hover:bg-white/10 hover:text-white"
                  title="Pick a random name"
                  aria-label="Pick a random name"
                >
                  <Dices className="h-5 w-5" />
                </button>
              </div>
            </div>
            <Button type="submit" size="lg" className="h-14 w-full text-lg" loading={loading}>
              {found.mode === "challenge" ? "Join challenge" : "Join"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setFound(null);
                setError(null);
              }}
              className="mx-auto flex items-center gap-1.5 text-sm text-muted hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> Different code
            </button>
          </form>
        )}
      </main>
    </Stage>
  );
}
