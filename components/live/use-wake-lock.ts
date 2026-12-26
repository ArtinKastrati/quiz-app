"use client";

import { useEffect } from "react";

/**
 * Keeps the screen on while `active` (phones and the projector used to fall
 * asleep in the middle of a game). Browsers drop the lock when the page is
 * hidden, so it is asked for again when the page comes back.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const ask = async () => {
      if (stopped || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (stopped) got.release().catch(() => {});
        else lock = got;
      } catch {
        // Not allowed (battery saver, for example): the game works without it.
      }
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", ask);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
