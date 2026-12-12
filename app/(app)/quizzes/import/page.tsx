import type { Metadata } from "next";
import { BackLink } from "@/components/ui/back-link";
import { PageHeader } from "@/components/ui/page-header";
import { ImportPanel } from "@/components/quiz/import-panel";

export const metadata: Metadata = { title: "Importo kuiz" };

export default function ImportQuizPage() {
  return (
    <>
      <PageHeader
        eyebrow={<BackLink href="/quizzes">Kuizet e mia</BackLink>}
        title="Importo kuiz"
        description="Ngarko një skedar JSON, CSV ose Excel, shiko pyetjet dhe ruaje."
      />
      <ImportPanel />
    </>
  );
}
