"use client";

import { useEffect, useState } from "react";
import { AVATARS, FIRST_AVATARS } from "@/lib/avatars";
import { createClient } from "@/lib/supabase/client";

let accepted: Promise<readonly string[]> | null = null;
/**
 * The characters this database accepts. Before migration 0014 that is only
 * the first sixteen, and a player who picked another would get a random one.
 */
export function availableAvatars() {
  accepted ??= (async () => {
    try {
      const { data, error } = await createClient().rpc("live_avatars");
      if (error || !Array.isArray(data)) throw error;
      return AVATARS.filter((a) => data.includes(a));
    } catch {
      accepted = null; // ask again next time
      return FIRST_AVATARS;
    }
  })();
  return accepted;
}
export function useAvatars() {
  const [list, setList] = useState<readonly string[]>(FIRST_AVATARS);
  useEffect(() => {
    let here = true;
    availableAvatars().then((l) => here && setList(l));
    return () => {
      here = false;
    };
  }, []);
  return list;
}
