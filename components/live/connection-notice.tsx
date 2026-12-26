"use client";

import { useCallback, useRef, useState } from "react";
import { WifiOff } from "lucide-react";

/** Counts failed refreshes: one is a hiccup, two in a row is a lost connection. */
export function useConnection() {
  const failed = useRef(0);
  const [lost, setLost] = useState(false);
  const report = useCallback((ok: boolean) => {
    failed.current = ok ? 0 : failed.current + 1;
    setLost(failed.current >= 2);
  }, []);
  return { lost, report };
}

export function ConnectionNotice({ lost }: { lost: boolean }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      {lost && (
        <span className="inline-flex animate-enter items-center gap-2 rounded-full bg-[#ffbf1f] px-4 py-2 font-display font-bold text-[#2a1800] shadow-[0_4px_0_0_#b07d00]">
          <WifiOff className="h-5 w-5" aria-hidden /> U shkëput interneti. Po rilidhemi…
        </span>
      )}
    </div>
  );
}
