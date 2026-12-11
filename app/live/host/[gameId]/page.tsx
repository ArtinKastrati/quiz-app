import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HostGame } from "@/components/live/host-game";
import type { HostGame as HostGameRow } from "@/lib/live";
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
    .select("id, quiz_id, quiz_title, code, status, current_index, question_started_at, time_limit, questions")
    .eq("id", gameId)
    .maybeSingle();

  if (error) throw new Error(`Could not load the game: ${error.message}`);
  if (!data) notFound();

  return <HostGame initialGame={data as HostGameRow} />;
}
