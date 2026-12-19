"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowBigUp, Loader2, Music, RotateCw, Shirt, Snowflake, Volleyball } from "lucide-react";
import { Animal } from "@/components/avatar/animal";
import { AvatarStudio } from "@/components/avatar/studio";
import { useWinter } from "@/components/festive/use-festive";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { encodeLook, loadWon, parseLook, type Look } from "@/lib/outfits";
import { buzz, sounds } from "@/lib/sound";
import { sendSignal, type Move } from "@/lib/stage-signals";

const ACT_CLASS: Record<Move, string> = {
  jump: "animate-act-jump",
  dance: "animate-act-dance",
  spin: "animate-act-spin",
  throw: "animate-act-throw",
};
const COOLDOWN_MS = 650;

/**
 * Waiting for the game: the phone is a controller for the player's animal
 * on the big screen, with a dressing room one tap away.
 */
export function PhoneLobby({
  gameId,
  playerId,
  nickname,
  avatar,
  canDress,
  onWear,
}: {
  gameId: string;
  playerId: string;
  nickname: string;
  avatar: string;
  canDress: boolean;
  onWear: (avatar: string) => void;
}) {
  const winter = useWinter();
  const [move, setMove] = useState<{ move: Move; n: number } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [dressing, setDressing] = useState(false);
  const [look, setLook] = useState<Look>(() => parseLook(avatar));
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  function act(m: Move) {
    if (waiting) return;
    const n = (move?.n ?? 0) + 1;
    setMove({ move: m, n });
    setWaiting(true);
    sendSignal(gameId, { player: playerId, move: m });
    sounds.boing();
    buzz(25);
    timers.current.push(window.setTimeout(() => setWaiting(false), COOLDOWN_MS));
  }

  if (dressing)
    return (
      <div className="m-auto w-full max-w-sm rounded-[28px] bg-white p-5 text-ink shadow-[0_8px_0_0_rgb(0_0_0/0.25)]">
        <AvatarStudio look={look} onChange={setLook} won={loadWon()} festive={winter} />
        <Button
          size="lg"
          className="mt-3 w-full"
          onClick={() => {
            onWear(encodeLook(look));
            setDressing(false);
          }}
        >
          Gati!
        </Button>
      </div>
    );

  const pad: { move: Move; label: string; icon: typeof Music; color: string }[] = [
    { move: "jump", label: "Kërce", icon: ArrowBigUp, color: "bg-[#7432ee] shadow-[0_6px_0_0_#4b1ba6] text-white" },
    { move: "dance", label: "Vallëzo", icon: Music, color: "bg-[#ff6145] shadow-[0_6px_0_0_#b93a1f] text-white" },
    { move: "spin", label: "Rrotullohu", icon: RotateCw, color: "bg-[#12b5a5] shadow-[0_6px_0_0_#0b7469] text-white" },
    { move: "throw", label: winter ? "Hidh borë" : "Hidh topin", icon: winter ? Snowflake : Volleyball, color: winter ? "bg-white shadow-[0_6px_0_0_#9fc3ea] text-[#16306a]" : "bg-[#ffbf1f] shadow-[0_6px_0_0_#b07d00] text-[#2a1800]" },
  ];

  return (
    <div className="m-auto flex w-full max-w-sm flex-col items-center text-center">
      <div
        key={move?.n ?? 0}
        className={cn(
          "h-48 w-32 origin-bottom",
          move ? ACT_CLASS[move.move] : "animate-pop-in",
          (move?.move === "jump" || move?.move === "dance") && "arms-up",
          move?.move === "throw" && "arm-throw",
        )}
      >
        <Animal avatar={avatar} view="body" mood={move ? "happy" : "idle"} className="h-full w-full" />
      </div>
      <h1 className="mt-2 text-3xl font-bold text-white">Je brenda, {nickname}!</h1>
      <p className="mt-1 text-white/80">Shiko ekranin e madh dhe luaj me kafshën tënde.</p>

      <div className="mt-5 grid w-full grid-cols-2 gap-3" role="group" aria-label="Lëviz kafshën">
        {pad.map(({ move: m, label, icon: Icon, color }) => (
          <button
            key={m}
            type="button"
            onClick={() => act(m)}
            aria-disabled={waiting}
            className={cn("flex h-[72px] items-center justify-center gap-2 rounded-2xl font-display text-xl font-bold transition active:translate-y-1 active:shadow-none", color, waiting && "opacity-70")}
          >
            <Icon className="h-6 w-6" strokeWidth={2.6} aria-hidden /> {label}
          </button>
        ))}
      </div>
      {canDress && (
        <button
          type="button"
          onClick={() => {
            setLook(parseLook(avatar));
            setDressing(true);
          }}
          className="mt-5 inline-flex h-12 items-center gap-2 rounded-2xl bg-lime-300 px-6 font-display text-lg font-bold text-ink shadow-[0_5px_0_0_#4d7c0f] active:translate-y-1 active:shadow-none"
        >
          <Shirt className="h-5 w-5" aria-hidden /> Ndërro veshjen
        </button>
      )}
      <p className="mt-5 inline-flex items-center gap-2 font-display text-white/80">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Po presim që të fillojë loja…
      </p>
    </div>
  );
}
