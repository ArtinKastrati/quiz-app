import type { Metadata } from "next";
import { LibraryQuiz } from "@/components/library/library-quiz";

export const metadata: Metadata = { title: "Kuiz publik" };

export default async function LibraryQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LibraryQuiz id={id} />;
}
