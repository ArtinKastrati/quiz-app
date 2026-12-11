import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ChevronRight, Crown, Users } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { QuizAvatar } from "@/components/quiz/quiz-avatar";
import { formatDateTime } from "@/lib/quiz";
import type { GameHistoryRow } from "@/lib/report";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/reports/status-badge";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("host_game_history");
  if (error) throw new Error(`Could not load reports: ${error.message}`);

  // Games nobody joined are not worth reporting on.
  const games = ((data ?? []) as GameHistoryRow[]).filter((g) => g.player_count > 0);

  return (
    <>
      <PageHeader title="Reports" description="Results of your live games — per player and per question." />

      {games.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No live games yet"
          description="Host a quiz live from My quizzes. When players join, the results show up here."
          action={<LinkButton href="/quizzes">Go to my quizzes</LinkButton>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_20px] gap-4 border-b border-border bg-surface-2/50 px-5 py-2.5 text-xs font-medium text-muted md:grid">
            <span>Quiz</span>
            <span>Played</span>
            <span>Players</span>
            <span>Winner</span>
            <span>Status</span>
            <span />
          </div>
          <ul className="divide-y divide-border">
            {games.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/reports/${g.id}`}
                  className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-surface-2/60 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_20px]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <QuizAvatar id={g.quiz_id ?? g.id} title={g.quiz_title} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-fg">{g.quiz_title}</span>
                      <span className="block text-xs text-muted md:hidden">
                        {formatDateTime(g.created_at)} · {g.player_count} players
                      </span>
                    </span>
                  </span>
                  <span className="hidden text-[13px] text-muted md:block">{formatDateTime(g.created_at)}</span>
                  <span className="hidden items-center gap-1.5 text-[13px] text-muted md:flex">
                    <Users className="h-3.5 w-3.5" aria-hidden /> {g.player_count}
                  </span>
                  <span className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
                    {g.winner ? (
                      <>
                        <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden />
                        <span className="truncate font-medium text-fg">{g.winner}</span>
                        <span className="shrink-0 tabular-nums text-muted">{g.top_score}</span>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </span>
                  <span className="hidden md:block">
                    <StatusBadge status={g.status} />
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
