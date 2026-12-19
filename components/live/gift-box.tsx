"use client";

import { useState } from "react";
import { Animal } from "@/components/avatar/animal";
import { useWinter } from "@/components/festive/use-festive";
import { Button } from "@/components/ui/button";
import { BACKGROUNDS, addWon, drawGift, encodeLook, giftOpened, itemKey, loadWon, markGiftOpened, parseLook } from "@/lib/outfits";
import { buzz, sounds } from "@/lib/sound";

/**
 * Three right answers in a row win a gift box with a rare piece of clothing.
 * The player opens it on the phone, and can put it on straight away.
 */
export function GiftBox({ gameId, index, avatar, onWear }: { gameId: string; index: number; avatar: string; onWear: (avatar: string) => void }) {
  const winter = useWinter();
  const [closed] = useState(() => !giftOpened(gameId, index) && drawGift(loadWon()) !== null);
  const [gift, setGift] = useState<ReturnType<typeof drawGift>>(null);
  const [worn, setWorn] = useState(false);
  if (!closed) return null;

  function open() {
    const item = drawGift(loadWon());
    if (!item) return;
    addWon(itemKey(item.slot, item.item.code));
    markGiftOpened(gameId, index);
    setGift(item);
    sounds.gift();
    buzz([30, 40, 30, 40, 120]);
  }

  if (!gift)
    return (
      <button
        type="button"
        onClick={open}
        className="mx-auto mt-6 flex w-full max-w-sm animate-enter items-center gap-4 rounded-3xl bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] p-4 text-left text-[#2a1800] shadow-[0_6px_0_0_#b45309] [animation-delay:900ms] active:translate-y-1 active:shadow-none"
      >
        <Box winter={winter} />
        <span>
          <span className="block font-display text-2xl font-bold leading-tight">Fitove një dhuratë!</span>
          <span className="block font-bold opacity-80">3 radhazi. Preke për ta hapur.</span>
        </span>
      </button>
    );

  const look = { ...parseLook(avatar), [gift.slot]: gift.item.code };
  return (
    <div className="mx-auto mt-6 w-full max-w-sm animate-gift-open rounded-3xl bg-white p-5 text-center text-ink shadow-[0_6px_0_0_rgb(0_0_0/0.25)]" role="status">
      <p className="font-display text-[15px] font-bold text-[#b45309]">★ Send i rrallë ★</p>
      <div className="mx-auto mt-3 h-32 w-32 rounded-full" style={{ background: look.bg === "0" ? "#ece2ff" : BACKGROUNDS[look.bg] }}>
        <Animal avatar={encodeLook(look)} mood="happy" view="bust" className="h-full w-full" />
      </div>
      <p className="mt-3 font-display text-2xl font-bold">{gift.item.name}</p>
      {worn ? (
        <p className="mt-2 font-bold text-[#0b7469]">E veshe! Të rri shumë bukur.</p>
      ) : (
        <Button
          variant="accent"
          size="lg"
          className="mt-3 w-full"
          onClick={() => {
            onWear(encodeLook(look));
            setWorn(true);
          }}
        >
          Vishe tani
        </Button>
      )}
    </div>
  );
}

function Box({ winter }: { winter: boolean }) {
  const [box, ribbon] = winter ? ["#e3263a", "#ffffff"] : ["#7432ee", "#c6f36b"];
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 animate-gift-shake overflow-visible" aria-hidden>
      <rect x="8" y="28" width="48" height="32" rx="4" fill={box} />
      <rect x="4" y="18" width="56" height="14" rx="4" fill={box} stroke="#000" strokeOpacity=".15" strokeWidth="2" />
      <path d="M32 18v42" stroke={ribbon} strokeWidth="8" />
      <path d="M32 18c-20-2-20-18-8-16 6 1 8 10 8 16zM32 18c20-2 20-18 8-16-6 1-8 10-8 16z" fill="none" stroke={ribbon} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
