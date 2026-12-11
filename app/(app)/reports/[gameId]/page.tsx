import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/reports/report-view";
import type { GameReport } from "@/lib/report";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Game report" };

export default async function GameReportPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(gameId)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("host_game_report", { p_game_id: gameId });
  if (error) {
    if (/not found/i.test(error.message)) notFound();
    throw new Error(`Could not load the report: ${error.message}`);
  }

  return <ReportView report={data as GameReport} />;
}
