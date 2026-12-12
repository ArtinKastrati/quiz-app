"use client";

import { useEffect, useState } from "react";
import { formatDate, formatDateTime } from "@/lib/quiz";

/**
 * A date in the viewer's own time zone. The server renders it in its time
 * zone (UTC on Vercel); after mounting it re-renders with the browser's.
 */
export function LocalTime({ iso, withTime = true, className }: { iso: string; withTime?: boolean; className?: string }) {
  const [, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {withTime ? formatDateTime(iso) : formatDate(iso)}
    </time>
  );
}
