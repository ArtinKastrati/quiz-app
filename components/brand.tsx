import Link from "next/link";
import { ListChecks } from "lucide-react";

export function Brand({ href = "/dashboard" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight text-fg">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
        <ListChecks className="h-4.5 w-4.5" aria-hidden />
      </span>
      QuizDesk
    </Link>
  );
}
