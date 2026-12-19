import type { Metadata } from "next";
import { Suspense } from "react";
import { LibraryBrowser } from "@/components/library/library-browser";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Biblioteka publike" };

export default function LibraryPage() {
  return (
    <>
      <PageHeader title="Biblioteka publike" description="Kuize të gatshme nga mësues të tjerë. Hapi, shikoji dhe luaji me klasën tënde." />
      <Suspense>
        <LibraryBrowser />
      </Suspense>
    </>
  );
}
