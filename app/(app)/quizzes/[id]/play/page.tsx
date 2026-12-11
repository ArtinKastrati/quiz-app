import type { Metadata } from "next";
import { HelpCircle, Pencil } from "lucide-react";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { QuizPlayer } from "@/components/quiz/quiz-player";
import { getQuizWithQuestions } from "@/lib/data";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Play quiz" };

export default async function PlayQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ quiz, questions }, user] = await Promise.all([getQuizWithQuestions(id), getCurrentUser()]);
  if (!user) redirect("/login");

  if (questions.length === 0) {
    return (
      <EmptyState
        icon={HelpCircle}
        title="This quiz has no questions"
        description="Add at least one question before playing."
        action={
          <LinkButton href={`/quizzes/${quiz.id}/edit`}>
            <Pencil className="h-4 w-4" aria-hidden /> Edit quiz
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
      questions={questions.map(({ id, question_text, question_type, options, correct_answer, image_url }) => ({
        id,
        image_url: image_url ?? null,
        question_text,
        question_type,
        options,
        correct_answer,
      }))}
    />
  );
}
