"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ClassEditor } from "./class-editor";

export function ClassList({ classes }: { classes: { id: string; name: string; students: number }[] }) {
  const [creating, setCreating] = useState(false);
  const add = (
    <Button onClick={() => setCreating(true)}>
      <Plus className="h-4 w-4" strokeWidth={3} aria-hidden /> Klasë e re
    </Button>
  );
  return (
    <>
      <PageHeader title="Klasat" description="Listat e nxënësve dhe notat e tyre nga çdo kuiz." actions={classes.length > 0 && add} />
      {classes.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Ende asnjë klasë"
          description="Shto nxënësit një herë. Pastaj ata zgjedhin emrin e tyre kur hyjnë, dhe notat mblidhen këtu."
          action={add}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => (
            <li key={c.id}>
              <Link href={`/classes/${c.id}`} className="group block rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30">
                <Card className="flex items-center gap-4 p-5 transition-colors group-hover:border-border-strong">
                  <span className="rounded-2xl bg-indigo-100 p-3 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    <Users className="h-6 w-6" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-xl font-semibold">{c.name}</span>
                    <span className="block text-[14px] text-muted">{c.students} nxënës</span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-muted/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {creating && <ClassEditor onClose={() => setCreating(false)} />}
    </>
  );
}
