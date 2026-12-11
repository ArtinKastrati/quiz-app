import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { ImportPanel } from "@/components/quiz/import-panel";

export const metadata: Metadata = { title: "Import quiz" };

export default function ImportQuizPage() {
  return (
    <>
      <PageHeader title="Import quiz" description="Upload a JSON, CSV or Excel file, review the questions, then save." />
      <ImportPanel />
    </>
  );
}
