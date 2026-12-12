import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Kuizi nuk u gjet"
      description="Mund të jetë fshirë, ose i përket një llogarie tjetër."
      action={<LinkButton href="/dashboard">Kryefaqja</LinkButton>}
    />
  );
}
