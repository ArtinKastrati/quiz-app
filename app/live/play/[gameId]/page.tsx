import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlayerGame } from "@/components/live/player-game";

export const metadata: Metadata = { title: "Duke luajtur" };

export default async function PlayLiveGamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(gameId)) notFound();
  return <PlayerGame gameId={gameId} />;
}
