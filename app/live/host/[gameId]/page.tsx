import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HostChallenge } from "@/components/live/host-challenge";
import { HostGame } from "@/components/live/host-game";
import type { HostGame as HostGameRow } from "@/lib/live";
import { HOST_GAME_COLUMNS } from "@/lib/live-columns";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Live game" };

export default async function HostGamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(gameId)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/live/host/${gameId}`);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("live_games")
    .select(HOST_GAME_COLUMNS)
    .eq("id", gameId)
    .maybeSingle();

  if (error) throw new Error(`Could not load the game: ${error.message}`);
  if (!data) notFound();

  const game = data as HostGameRow;
  return game.mode === "challenge" ? <HostChallenge initialGame={game} /> : <HostGame initialGame={game} />;
}
