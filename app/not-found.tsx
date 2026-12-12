import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-20">
      <EmptyState
        icon={SearchX}
        title="Faqja nuk u gjet"
        description="Faqja që kërkon nuk ekziston."
        action={<LinkButton href="/dashboard">Shko te kryefaqja</LinkButton>}
      />
    </main>
  );
}
