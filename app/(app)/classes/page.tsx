import type { Metadata } from "next";
import { ClassList } from "@/components/classes/class-list";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Klasat" };

export default async function ClassesPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("classes").select("id, name, class_students(count)").order("name");
  if (error) {
    return (
      <>
        <PageHeader title="Klasat" />
        <Alert tone="error">{friendlyError(error, "Klasat nuk u ngarkuan.")}</Alert>
      </>
    );
  }
  const classes = (data as { id: string; name: string; class_students: { count: number }[] }[]).map((c) => ({
    id: c.id,
    name: c.name,
    students: c.class_students[0]?.count ?? 0,
  }));
  return <ClassList classes={classes} />;
}
