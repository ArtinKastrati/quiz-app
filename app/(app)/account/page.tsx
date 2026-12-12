import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountPanel } from "@/components/auth/account-panel";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Llogaria" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const [user, { reset }] = await Promise.all([getCurrentUser(), searchParams]);
  if (!user) redirect("/login");
  return (
    <>
      <PageHeader title="Llogaria" description="Fjalëkalimi dhe seancat e tua." />
      <AccountPanel email={user.email ?? ""} reset={reset === "1"} />
    </>
  );
}
