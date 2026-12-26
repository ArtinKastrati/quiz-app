import type { Metadata } from "next";
import { HelpCircle, Pencil } from "lucide-react";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { QuizPlayer } from "@/components/quiz/quiz-player";
import { getQuizWithQuestions } from "@/lib/data";
import { mixedOrder } from "@/lib/versions";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Provo kuizin" };

export default async function PlayQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ quiz, questions }, user] = await Promise.all([getQuizWithQuestions(id), getCurrentUser()]);
  if (!user) redirect("/login");

  if (questions.length === 0) {
    return (
      <EmptyState
        icon={HelpCircle}
        title="Ky kuiz nuk ka pyetje"
        description="Shto të paktën një pyetje përpara se ta luash."
        action={
          <LinkButton href={`/quizzes/${quiz.id}/edit`}>
            <Pencil className="h-4 w-4" aria-hidden /> Ndrysho kuizin
          </LinkButton>
        }
      />
    );
  }

  return (
    <QuizPlayer
      quizId={quiz.id}
      title={quiz.title}
      userId={user.id}
      questions={questions.map(({ id, question_text, question_type, options, correct_answer, correct_answers, select_all, image_url, explanation }) => ({
        id,
        correct_answers: correct_answers ?? null,
        select_all: select_all ?? false,
        image_url: image_url ?? null,
        explanation: explanation ?? null,
        question_text,
        question_type,
        options: question_type === "ordering" ? mixedOrder(options.length, crypto.randomUUID()).map((i) => options[i]) : options,
        correct_answer,
      }))}
    />
  );
}
