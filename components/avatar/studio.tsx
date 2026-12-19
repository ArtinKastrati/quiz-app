"use client";

import { useState } from "react";
import { Crown, Dices, Gift, Glasses as GlassesIcon, Lock, Palette, PawPrint, Ribbon } from "lucide-react";
import { AVATARS } from "@/lib/avatars";
import { cn } from "@/lib/cn";
import { BACKGROUNDS, ITEMS, canWear, encodeLook, itemKey, randomLook, rareItems, type Look, type Slot } from "@/lib/outfits";
import { buzz, sounds } from "@/lib/sound";
import { Animal, type Mood } from "./animal";

type Tab = "animal" | Slot;
const TABS: { tab: Tab; label: string; icon: typeof Crown }[] = [
  { tab: "animal", label: "Kafsha", icon: PawPrint },
  { tab: "hat", label: "Kapele", icon: Crown },
  { tab: "glasses", label: "Syze", icon: GlassesIcon },
  { tab: "neck", label: "Qafa", icon: Ribbon },
  { tab: "bg", label: "Sfondi", icon: Palette },
];

/** The dressing room: pick an animal and dress it, with a live preview. */
export function AvatarStudio({ look, onChange, won, festive }: { look: Look; onChange: (look: Look) => void; won: readonly string[]; festive: boolean }) {
  const [tab, setTab] = useState<Tab>("animal");
  const [mood, setMood] = useState<Mood>("idle");
  const [pop, setPop] = useState(0);
  const [hint, setHint] = useState(false);

  function change(next: Look) {
    onChange(next);
    setHint(false);
    setPop((n) => n + 1);
    setMood("happy");
    window.setTimeout(() => setMood("idle"), 900);
    sounds.lock();
  }
  function tickle() {
    setPop((n) => n + 1);
    setMood("happy");
    window.setTimeout(() => setMood("idle"), 900);
    sounds.giggle();
    buzz(20);
  }

  const rareTotal = rareItems().length;
  const cell = "relative flex aspect-square items-center justify-center rounded-2xl p-1.5 transition";
  const on = "bg-indigo-100 ring-[3px] ring-inset ring-indigo-600";
  const off = "bg-[#f4effd] hover:bg-indigo-100";

  return (
    <div>
      <div className="relative mx-auto h-36 w-36">
        <button
          type="button"
          onClick={tickle}
          className="block h-full w-full rounded-full shadow-[0_5px_0_0_rgb(29_17_53/0.18)]"
          style={{ background: look.bg === "0" ? "#ece2ff" : BACKGROUNDS[look.bg] }}
          aria-label="Gudulise kafshën"
        >
          <span key={pop} className={cn("block h-full w-full p-4 pt-6", pop > 0 && "animate-boing")}>
            <Animal avatar={encodeLook(look)} mood={mood} className="h-full w-full" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => change(randomLook(won, festive))}
          className="absolute -right-3 bottom-0 flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-300 text-ink shadow-[0_4px_0_0_#4d7c0f] active:translate-y-0.5 active:shadow-none"
          aria-label="Vishe rastësisht"
          title="Vishe rastësisht"
        >
          <Dices className="h-6 w-6" aria-hidden />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-5 gap-1 rounded-2xl bg-[#f4effd] p-1" role="tablist" aria-label="Dollapi">
        {TABS.map(({ tab: t, label, icon: Icon }) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setHint(false);
            }}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[12px] font-bold transition",
              tab === t ? "bg-white text-indigo-700 shadow-[0_2px_0_0_rgb(29_17_53/0.12)]" : "text-[#5b4f75] hover:text-ink",
            )}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div className="calm mt-2 h-[164px] overflow-y-auto overscroll-contain p-0.5">
        {tab === "animal" ? (
          <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Kafsha jote">
            {AVATARS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={look.animal === a}
                aria-label={`Kafsha ${a}`}
                onClick={() => change({ ...look, animal: a })}
                className={cn(cell, look.animal === a ? on : off)}
              >
                <Animal avatar={a} className="h-full w-full" />
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={TABS.find((t) => t.tab === tab)?.label}>
            <button type="button" role="radio" aria-checked={look[tab] === "0"} aria-label="Asgjë" onClick={() => change({ ...look, [tab]: "0" })} className={cn(cell, look[tab] === "0" ? on : off)}>
              <span className="h-7 w-7 rounded-full border-[3px] border-[#9a8fb5] bg-[linear-gradient(135deg,transparent_46%,#9a8fb5_46%_54%,transparent_54%)]" aria-hidden />
            </button>
            {ITEMS[tab]
              .filter((i) => !i.winter || festive)
              .map((item) => {
                const open = canWear(tab, item.code, won, festive);
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={look[tab] === item.code}
                    aria-label={open ? item.name : `${item.name} (e kyçur)`}
                    title={item.name}
                    onClick={() => (open ? change({ ...look, [tab]: item.code }) : setHint(true))}
                    className={cn(cell, look[tab] === item.code ? on : off)}
                  >
                    {tab === "bg" ? (
                      <span className={cn("h-full w-full rounded-xl", !open && "opacity-35")} style={{ background: BACKGROUNDS[item.code] }} aria-hidden />
                    ) : (
                      <span className={cn("block h-full w-full", tab === "hat" && "px-1 pt-2.5", tab === "neck" && "pb-2", !open && "opacity-35 grayscale")}>
                        <Animal avatar={encodeLook({ ...look, hat: "0", glasses: "0", neck: "0", bg: "0", [tab]: item.code })} className="h-full w-full" />
                      </span>
                    )}
                    {!open && (
                      <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#ffbf1f] text-[#2a1800]" aria-hidden>
                        <Lock className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    )}
                    {item.winter && (
                      <span className="absolute left-1 top-0.5 text-[13px] leading-none" aria-hidden>
                        ❄️
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        )}
      </div>
      <p className={cn("mt-1.5 flex items-center justify-center gap-1.5 text-center text-[13px] font-bold", hint ? "text-indigo-700" : "text-[#5b4f75]")} aria-live="polite">
        <Gift className="h-4 w-4 shrink-0" aria-hidden />
        {hint ? "E rrallë! Jep 3 përgjigje të sakta radhazi për një dhuratë." : `Sende të rralla: ${won.filter((k) => rareItems().some((r) => itemKey(r.slot, r.item.code) === k)).length} nga ${rareTotal}`}
      </p>
    </div>
  );
}
