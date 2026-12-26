import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StudentSheets } from "@/components/classes/student-sheets";
import type { GradebookData } from "@/lib/gradebook";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Fletët e nxënësve" };

const day = (v: string | string[] | undefined) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export default async function StudentSheetsPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getCurrentUser())) redirect("/login");
  const { classId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(classId)) notFound();
  const { student, from, to } = await searchParams;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("class_gradebook", { p_class_id: classId });
  if (error) {
    if (/class not found/i.test(error.message)) notFound();
    throw new Error(`Klasa nuk u ngarkua: ${error.message}`);
  }
  const book = data as GradebookData;
  if (typeof student === "string" && !book.students.some((s) => s.id === student)) notFound();
  return <StudentSheets data={book} studentId={typeof student === "string" ? student : undefined} from={day(from)} to={day(to)} />;
}
