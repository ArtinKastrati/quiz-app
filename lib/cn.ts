import { twMerge } from "tailwind-merge";

/** Join class names; later Tailwind classes override conflicting earlier ones. */
export function cn(...classes: Array<string | false | null | undefined>) {
  return twMerge(classes.filter(Boolean).join(" "));
}
