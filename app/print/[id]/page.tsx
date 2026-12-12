import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrintableQuiz } from "@/components/quiz/printable-quiz";
import { getQuizWithQuestions } from "@/lib/data";
import { rowsToDraft } from "@/lib/quiz";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Printo kuizin" };

export default async function PrintQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const { quiz, questions } = await getQuizWithQuestions(id);
  return <PrintableQuiz draft={rowsToDraft(quiz, questions)} />;
}
