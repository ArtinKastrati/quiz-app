import type { Metadata } from "next";
import { SharedQuizView } from "@/components/quiz/shared-quiz-view";

export const metadata: Metadata = { title: "Kuiz i ndarë" };

export default async function SharedQuizPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SharedQuizView token={token} />;
}
