"use client";

import { RotateCcw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-10">
      <Alert tone="error" title="Diçka shkoi keq">
        {error.message || "Ndodhi një gabim i papritur."}
      </Alert>
      <div className="flex gap-2">
        <Button onClick={reset}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Provo përsëri
        </Button>
        <LinkButton href="/dashboard" variant="secondary">
          Kryefaqja
        </LinkButton>
      </div>
    </div>
  );
}
