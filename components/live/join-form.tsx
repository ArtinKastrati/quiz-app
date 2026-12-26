"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarClock, Dices, Lock } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { availableAvatars } from "@/components/avatar/use-avatars";
import { friendlyError } from "@/lib/errors";
import { clearCredentials, loadCredentials, randomNickname, saveCredentials, type GameMode } from "@/lib/live";
import { createClient } from "@/lib/supabase/client";
import { AvatarStudio } from "@/components/avatar/studio";
import { useFestive } from "@/components/festive/use-festive";
import { encodeLook, loadLook, loadWon, plainLook, randomLook, saveLook, type Look } from "@/lib/outfits";

const inputClass =
  "h-16 w-full rounded-2xl border-[3px] border-ink/15 bg-[#f4effd] px-4 text-center font-display text-2xl font-bold text-ink placeholder:text-xl placeholder:font-semibold placeholder:tracking-normal placeholder:text-[#9a8fb5] transition focus:border-indigo-500 focus:outline-none";

interface FoundGame {
  game_id: string;
  quiz_title: string;
  mode: GameMode;
  locked: boolean;
  random_names?: boolean;
  /** Set when the game belongs to a class (migration 0016). */
  class_name?: string | null;
  students?: { id: string; name: string; taken: boolean }[] | null;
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
  const [studentId, setStudentId] = useState("");
  const festive = useFestive();
  const [look, setLook] = useState<Look>(() => plainLook("🦊"));
  const [won, setWon] = useState<string[]>([]);
  // Last time's outfit (or a random one), read after mount so server and
  // browser render the same first frame.
  useEffect(() => {
    const mine = loadWon();
    setWon(mine);
    let here = true;
    availableAvatars().then((animals) => {
      if (here) setLook(loadLook(festive, animals) ?? randomLook(mine, festive, Math.random, animals));
    });
    return () => {
      here = false;
    };
  }, [festive]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoLooked = useRef(false);

  const lookup = useCallback(
    async (value: string) => {
      setError(null);
      if (!/^\d{6}$/.test(value)) return setError("Kodi i lojës ka 6 shifra.");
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
          return setError("Mësuesi e ka kyçur lojën. Kërkoji ta hapë.");
        }
        setFound(game);
        setStudentId("");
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
    if (found?.students && !studentId) return setError("Zgjidh emrin tënd nga lista.");
    if (!found?.students && !found?.random_names && !nickname.trim()) return setError("Shkruaj një emër.");
    setLoading(true);
    try {
      const supabase = createClient();
      let res = found?.students
        ? await supabase.rpc("join_class_game", { p_code: code, p_student_id: studentId, p_avatar: look.animal })
        : await supabase.rpc("join_game", { p_code: code, p_nickname: nickname.trim(), p_avatar: look.animal });
      // Databases without migration 0011 have no avatars: join without one.
      if (res.error && !found?.students && /join_game|p_avatar/i.test(res.error.message) && /could not find|does not exist/i.test(res.error.message)) {
        res = await supabase.rpc("join_game", { p_code: code, p_nickname: nickname.trim() });
      }
      if (res.error) throw res.error;
      const joined = res.data as { game_id: string; player_id: string; token: string; nickname: string; avatar?: string | null };
      saveLook(look);
      const avatar = encodeLook(look);
      // The outfit is put on separately: databases without migration 0012
      // only know the plain animals, and then that is what the player gets.
      if (avatar !== look.animal) await supabase.rpc("set_avatar", { p_player_id: joined.player_id, p_token: joined.token, p_avatar: avatar });
      saveCredentials(joined.game_id, { player_id: joined.player_id, token: joined.token, nickname: joined.nickname, avatar: joined.avatar ?? null });
      pingGame(joined.game_id);
      router.push(`/live/play/${joined.game_id}`);
    } catch (err) {
      setError(friendlyError(err));
      setLoading(false);
      // Someone may have taken the name meanwhile: read the list again.
      if (found?.students) {
        const { data } = await createClient().rpc("find_game", { p_code: code });
        if (data) setFound(data as FoundGame);
      }
    }
  }

  return (
    <Stage>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="mb-7">
          <Brand href="/" light />
        </div>

        {!found ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(code);
            }}
            noValidate
            className="w-full max-w-sm space-y-4 rounded-[28px] border-[3px] border-ink bg-white p-6 text-ink shadow-[8px_10px_0_0_#120a26] sm:p-8"
          >
            <div className="text-center">
              <h1 className="text-4xl font-bold text-ink">Hyr në lojë</h1>
              <p className="mt-1.5 text-[#5b4f75]">Shkruaj kodin nga ekrani i mësuesit.</p>
            </div>
            {error && (
              <Alert tone="error">
                {/locked/i.test(error) && <Lock className="mr-1 inline h-4 w-4 align-[-2px]" aria-hidden />}
                {error}
              </Alert>
            )}
            <div>
              <label htmlFor="code" className="sr-only">
                Kodi i lojës
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Kodi i lojës"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className={`${inputClass} tracking-[0.3em]`}
                autoFocus
              />
            </div>
            <Button type="submit" size="lg" className="h-14 w-full text-xl" loading={loading}>
              Vazhdo
            </Button>
            <p className="text-center text-[14px] font-bold text-[#5b4f75]">Nuk duhet llogari.</p>
          </form>
        ) : (
          <form
            onSubmit={join}
            noValidate
            className="w-full max-w-sm space-y-4 rounded-[28px] border-[3px] border-ink bg-white p-6 text-ink shadow-[8px_10px_0_0_#120a26] sm:p-8"
          >
            <div className="text-center">
              <p className="font-display font-semibold text-indigo-600">Loja {code}</p>
              <h1 className="mt-1 truncate text-3xl font-bold text-ink">{found.quiz_title}</h1>
              {found.mode === "challenge" && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-lime-300 px-3 py-1 text-[13px] font-bold text-ink">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Luaj me ritmin tënd
                </p>
              )}
            </div>
            {error && <Alert tone="error">{error}</Alert>}
            {found.students ? (
              <div>
                <label htmlFor="student" className="mb-1.5 block text-center font-display text-lg font-semibold text-ink">
                  Kush je ti? <span className="text-indigo-600">({found.class_name})</span>
                </label>
                <select
                  id="student"
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    setError(null);
                  }}
                  className={`${inputClass} !px-3 !text-lg`}
                >
                  <option value="">Zgjidh emrin tënd</option>
                  {found.students.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.taken}>
                      {s.name}
                      {s.taken ? " (ka hyrë)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : found.random_names ? (
              <p className="rounded-2xl bg-indigo-50 p-4 text-center text-[15px] font-semibold text-indigo-900">
                <Dices className="mx-auto mb-1 h-6 w-6 text-indigo-600" aria-hidden />
                Në këtë lojë mësuesi të jep një emër të rastësishëm. Kliko më poshtë për ta zbuluar!
              </p>
            ) : (
            <div>
              <label htmlFor="nickname" className="mb-1.5 block text-center font-display text-lg font-semibold text-ink">
                Si të quajmë?
              </label>
              <div className="relative">
                <input
                  id="nickname"
                  autoComplete="off"
                  maxLength={20}
                  placeholder="Emri yt"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className={`${inputClass} pr-12`}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setNickname(randomNickname())}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-indigo-600 transition hover:bg-indigo-100"
                  title="Zgjidh një emër rastësor"
                  aria-label="Zgjidh një emër rastësor"
                >
                  <Dices className="h-5 w-5" />
                </button>
              </div>
            </div>
            )}
            <AvatarStudio look={look} onChange={setLook} won={won} festive={festive} />
            <Button type="submit" size="lg" className="h-14 w-full text-xl" loading={loading}>
              {found.mode === "challenge" ? "Hyr në sfidë" : "Hyr në lojë"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setFound(null);
                setError(null);
              }}
              className="mx-auto flex items-center gap-1.5 font-bold text-[#5b4f75] hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> Kod tjetër
            </button>
          </form>
        )}
      </main>
    </Stage>
  );
}
