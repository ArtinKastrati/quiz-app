import Link from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "accent";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

// Solid bottom shadows make buttons feel like physical keys that press down.
const press = "active:translate-y-[2px] active:shadow-none";

const variants: Record<Variant, string> = {
  primary: cn("bg-indigo-600 text-white shadow-[0_4px_0_0_var(--color-indigo-800)] hover:bg-indigo-500", press),
  accent: cn("bg-lime-400 text-ink shadow-[0_4px_0_0_#4d7c0f] hover:bg-lime-300", press),
  secondary: cn("bg-surface text-fg border-2 border-border shadow-[0_3px_0_0_var(--border)] hover:border-border-strong hover:bg-surface-2", press),
  danger: cn("bg-red-500 text-white shadow-[0_4px_0_0_#991b1b] hover:bg-red-400", press),
  ghost: "text-muted hover:text-fg hover:bg-surface-2",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[14px] gap-1.5 rounded-xl",
  md: "h-10 px-4 text-[15px] gap-2 rounded-xl",
  lg: "h-12 px-6 text-[17px] gap-2 rounded-2xl",
  icon: "h-10 w-10 rounded-xl",
  "icon-sm": "h-9 w-9 rounded-xl",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center font-display font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform,box-shadow] duration-100",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30",
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
    variants[variant],
    sizes[size],
    className,
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function Button({ variant, size, loading, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

interface LinkButtonProps extends React.ComponentProps<typeof Link> {
  variant?: Variant;
  size?: Size;
}

export function LinkButton({ variant, size, className, ...props }: LinkButtonProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
