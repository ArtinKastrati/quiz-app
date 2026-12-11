import type { Metadata } from "next";
import { BackLink } from "@/components/ui/back-link";
import { PageHeader } from "@/components/ui/page-header";
import { QuizEditor } from "@/components/quiz/quiz-editor";
import { emptyQuiz } from "@/lib/quiz";

export const metadata: Metadata = { title: "Create quiz" };

export default function CreateQuizPage() {
  return (
    <>
      <PageHeader eyebrow={<BackLink href="/quizzes">My quizzes</BackLink>} title="Create quiz" description="Add a title, then write your questions and mark the correct answers." />
      <QuizEditor initial={emptyQuiz()} saveLabel="Create quiz" />
    </>
  );
}
