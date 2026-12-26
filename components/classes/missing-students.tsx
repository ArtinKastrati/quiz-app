"use client";

import { useEffect, useState } from "react";
import { UserX } from "lucide-react";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";

/** Students of the class who have not joined this game. */
export function MissingStudents({
  gameId,
  classId,
  joined,
  playedAt,
  label,
  className,
}: {
  gameId: string;
  classId: string;
  /** Number of players: the list is read again when it changes. */
  joined: number;
  /** Leaves out students added to the class after this time. */
  playedAt?: string;
  label: string;
  className?: string;
}) {
  const [names, setNames] = useState<string[] | null>(null);
  useEffect(() => {
    let here = true;
    const supabase = createClient();
    Promise.all([
      supabase.from("class_students").select("id, name, created_at").eq("class_id", classId).order("name"),
      supabase.from("live_players").select("student_id").eq("game_id", gameId),
    ]).then(([students, players]) => {
      if (!here || !students.data || !players.data) return;
      const inside = new Set(players.data.map((p) => p.student_id));
      setNames(students.data.filter((s) => !inside.has(s.id) && (!playedAt || Date.parse(s.created_at) <= Date.parse(playedAt))).map((s) => s.name));
    });
    return () => {
      here = false;
    };
  }, [classId, gameId, joined, playedAt]);

  if (!names?.length) return null;
  return (
    <p className={cn("flex items-start gap-2 text-[15px]", className)}>
      <UserX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>
        <span className="font-bold">
          {label} ({names.length}):
        </span>{" "}
        {names.join(", ")}
      </span>
    </p>
  );
}
