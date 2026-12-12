import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "./supabase/server";
import type { QuestionRow, QuizResultRow, QuizRow, QuizSummary } from "./types";

/** All quizzes of the signed-in user with their question counts (RLS scopes the query). */
export async function getQuizSummaries(): Promise<QuizSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quizzes")
    // "*" so the list still loads on a database without the newer columns.
    .select("*, questions(count)")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Kuizet nuk u ngarkuan: ${error.message}`);

  return (data ?? []).map((q) => ({
    id: q.id,
    title: q.title,
    description: q.description ?? "",
    created_at: q.created_at,
    updated_at: q.updated_at,
    question_count: (q.questions as unknown as { count: number }[])?.[0]?.count ?? 0,
    tags: Array.isArray(q.tags) ? (q.tags as string[]) : [],
    share_token: (q.share_token as string | null | undefined) ?? null,
  }));
}

export async function getAttemptCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase.from("quiz_results").select("id", { count: "exact", head: true });
  if (error) return 0;
  return count ?? 0;
}

/** A quiz with its ordered questions; 404s if it does not exist or is not the user's. */
export async function getQuizWithQuestions(id: string): Promise<{ quiz: QuizRow; questions: QuestionRow[] }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const [quizRes, questionsRes] = await Promise.all([
    supabase.from("quizzes").select("*").eq("id", id).maybeSingle(),
    supabase.from("questions").select("*").eq("quiz_id", id).order("position", { ascending: true }),
  ]);

  if (quizRes.error) throw new Error(`Kuizi nuk u ngarkua: ${quizRes.error.message}`);
  if (!quizRes.data) notFound();
  if (questionsRes.error) throw new Error(`Pyetjet nuk u ngarkuan: ${questionsRes.error.message}`);

  return { quiz: quizRes.data as QuizRow, questions: (questionsRes.data ?? []) as QuestionRow[] };
}

export async function getQuiz(id: string): Promise<QuizRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("quizzes").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Kuizi nuk u ngarkua: ${error.message}`);
  if (!data) notFound();
  return data as QuizRow;
}

export async function getQuizResults(quizId: string, limit = 20): Promise<QuizResultRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("quiz_results")
    .select("*")
    .eq("quiz_id", quizId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Rezultatet nuk u ngarkuan: ${error.message}`);
  return (data ?? []).map((r) => ({ ...r, percentage: Number(r.percentage) })) as QuizResultRow[];
}
