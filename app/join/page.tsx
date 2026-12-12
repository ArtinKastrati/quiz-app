import type { Metadata } from "next";
import { Suspense } from "react";
import { JoinForm } from "@/components/live/join-form";

export const metadata: Metadata = { title: "Hyr në lojë" };

export default function JoinPage() {
  return (
    <Suspense>
      <JoinForm />
    </Suspense>
  );
}
