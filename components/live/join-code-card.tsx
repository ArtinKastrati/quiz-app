"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

/** Compact "enter a game code" box used on the home page. */
export function JoinCodeCard() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from the host's screen.");
      return;
    }
    router.push(`/join?code=${code}`);
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-6">
      <label htmlFor="home-code" className="text-sm font-medium text-white">
        Join a game
      </label>
      <p className="mt-0.5 text-[13px] text-white/60">No account needed — just the code on the host&apos;s screen.</p>
      <div className="mt-4 flex gap-2">
        <input
          id="home-code"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Game code"
          value={code}
          onChange={(e) => {
            setError(null);
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
          }}
          className="h-12 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.07] px-4 text-lg font-semibold tracking-[0.25em] text-white placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-white/40 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/20"
        />
        <button
          type="submit"
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-indigo-500 px-5 font-semibold text-white shadow-lg shadow-indigo-950/40 transition-colors hover:bg-indigo-400"
        >
          Join <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {error && <p className="mt-2 text-[13px] text-red-300">{error}</p>}
    </form>
  );
}
