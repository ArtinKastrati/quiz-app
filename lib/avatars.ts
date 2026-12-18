import type { LivePlayer } from "./live";
import type { createClient } from "./supabase/client";

type PlayersResult = { data: LivePlayer[] | null; error: { message: string } | null };

/** The animals players can pick (keep in step with live_avatars() in migration 0011). */
export const AVATARS = ["🦊", "🐼", "🐯", "🦁", "🐸", "🐵", "🐨", "🐰", "🐻", "🐶", "🐱", "🦄", "🐙", "🐢", "🦉", "🐧"] as const;

export function randomAvatar() {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)];
}

const BASE_PLAYER_COLUMNS = "id, nickname, score, streak, joined_at, current_index, finished_at";
// Off once reading the avatar fails but the rest works (before migration 0011).
let avatarColumn = true;

/** A game's players for the host, best first, with avatars when the database has them. */
export async function fetchPlayers(supabase: ReturnType<typeof createClient>, gameId: string): Promise<PlayersResult> {
  const query = async (columns: string) =>
    (await supabase
      .from("live_players")
      .select(columns)
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .order("joined_at", { ascending: true })) as unknown as PlayersResult;
  if (avatarColumn) {
    const res = await query(`${BASE_PLAYER_COLUMNS}, avatar`);
    if (!res.error) return res;
    // No avatar column (or no right to read it): try without, and stop asking.
    const plain = await query(BASE_PLAYER_COLUMNS);
    if (!plain.error) avatarColumn = false;
    return plain;
  }
  return query(BASE_PLAYER_COLUMNS);
}
