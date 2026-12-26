import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/reports/report-view";
import type { GameReport } from "@/lib/report";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Raporti i lojës" };

export default async function GameReportPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(gameId)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("host_game_report", { p_game_id: gameId });
  if (error) {
    if (/not found/i.test(error.message)) notFound();
    throw new Error(`Raporti nuk u ngarkua: ${error.message}`);
  }

  // The class is only known from migration 0016 on; without it this is empty.
  const { data: game } = await supabase.from("live_games").select("class_id").eq("id", gameId).maybeSingle();
  return <ReportView report={data as GameReport} classId={game?.class_id ?? null} />;
}
