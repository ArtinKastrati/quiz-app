"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

/** Creates a live game for a quiz and opens the host screen. */
export function HostLiveButton({
  quizId,
  disabled,
  onError,
  size = "sm",
  variant = "secondary",
}: {
  quizId: string;
  disabled?: boolean;
  onError: (message: string) => void;
  size?: "sm" | "md";
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    try {
      const { data, error } = await createClient().rpc("host_create_game", { p_quiz_id: quizId, p_time_limit: 20 });
      if (error) throw error;
      router.push(`/live/host/${data as string}`);
    } catch (e) {
      setLoading(false);
      onError(friendlyError(e, "Could not start a live game."));
    }
  }

  return (
    <Button variant={variant} size={size} onClick={start} loading={loading} disabled={disabled}>
      {!loading && <Radio className="h-3.5 w-3.5" aria-hidden />} Host live
    </Button>
  );
}
