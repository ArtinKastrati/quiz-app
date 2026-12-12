"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

/** Big "enter a game code" card used on the home page. */
export function JoinCodeCard() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Shkruaj kodin me 6 shifra nga ekrani i mësuesit.");
      return;
    }
    router.push(`/join?code=${code}`);
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="relative rotate-1 rounded-[28px] border-[3px] border-ink bg-white p-6 text-ink shadow-[8px_10px_0_0_#120a26] sm:p-8"
    >
      <span className="absolute -top-4 left-6 -rotate-3 rounded-full bg-lime-300 px-3 py-1 font-display text-sm font-bold text-ink ring-[3px] ring-ink">
        Për nxënësit
      </span>
      <label htmlFor="home-code" className="block font-display text-2xl font-bold">
        Hyr në lojë
      </label>
      <p className="mt-1 text-[15px] text-[#5b4f75]">Pa llogari. Vetëm kodi në ekranin e mësuesit.</p>
      <input
        id="home-code"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Kodi i lojës"
        value={code}
        onChange={(e) => {
          setError(null);
          setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
        }}
        className="mt-5 h-16 w-full rounded-2xl border-[3px] border-ink/15 bg-[#f4effd] px-4 text-center font-display text-3xl font-bold tracking-[0.3em] text-ink placeholder:text-xl placeholder:font-semibold placeholder:tracking-normal placeholder:text-[#9a8fb5] focus:border-indigo-500 focus:outline-none"
      />
      <button
        type="submit"
        className="mt-3 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 font-display text-xl font-bold text-white shadow-[0_5px_0_0_var(--color-indigo-800)] transition-transform hover:bg-indigo-500 active:translate-y-[3px] active:shadow-none"
      >
        Hyr <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />
      </button>
      {error && <p className="mt-3 text-center text-[14px] font-bold text-red-600">{error}</p>}
    </form>
  );
}
