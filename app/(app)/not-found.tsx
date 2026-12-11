import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Quiz not found"
      description="It may have been deleted, or it belongs to another account."
      action={<LinkButton href="/dashboard">Back to dashboard</LinkButton>}
    />
  );
}
