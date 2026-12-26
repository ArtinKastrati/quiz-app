import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClassView } from "@/components/classes/class-view";
import type { GradebookData } from "@/lib/gradebook";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Klasa" };

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("class_gradebook", { p_class_id: id });
  if (error) {
    if (/class not found/i.test(error.message)) notFound();
    throw new Error(`Klasa nuk u ngarkua: ${error.message}`);
  }
  return <ClassView data={data as GradebookData} />;
}
