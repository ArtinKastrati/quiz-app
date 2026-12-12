import { cn } from "@/lib/cn";

const fieldBase =
  "w-full rounded-xl border-2 border-border bg-surface px-3.5 text-[15px] text-fg placeholder:text-muted/70 transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 disabled:opacity-60";
const invalidCls = "border-red-400 hover:border-red-400 focus:border-red-500 focus:ring-red-500/10";

export function Input({ className, invalid, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={cn(fieldBase, "h-11", invalid && invalidCls, className)} aria-invalid={invalid || undefined} {...props} />;
}

export function Textarea({
  className,
  invalid,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      className={cn(fieldBase, "min-h-20 resize-y py-2.5 leading-relaxed", invalid && invalidCls, className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[14px] font-bold text-fg", className)} {...props} />;
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-[14px] font-semibold text-red-600 dark:text-red-400">{children}</p>;
}
