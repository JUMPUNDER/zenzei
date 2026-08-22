import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type ActionVariant = "primary" | "secondary" | "quiet" | "danger";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-semibold outline-none transition-[background-color,color,border-color,transform,opacity,box-shadow] duration-[180ms] focus-visible:ring-4 focus-visible:ring-focus-ring disabled:pointer-events-none disabled:opacity-45 active:translate-y-px";

const variants: Record<ActionVariant, string> = {
  primary:
    "bg-primary text-on-primary shadow-[var(--shadow-primary-strong)] hover:bg-primary-hover hover:shadow-[var(--shadow-primary-hover)] dark:shadow-none",
  secondary:
    "border border-border-strong bg-surface text-ink hover:border-ink/25 hover:bg-background",
  quiet: "bg-transparent text-ink-secondary hover:bg-surface-strong hover:text-ink",
  danger: "bg-danger text-on-danger hover:opacity-90",
};

export function actionClassName(
  variant: ActionVariant = "primary",
  className = "",
) {
  return `${base} ${variants[variant]} ${className}`.trim();
}

export function ActionLink({
  href,
  children,
  variant = "primary",
  className = "",
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
  variant?: ActionVariant;
}) {
  return (
    <Link
      href={href}
      className={actionClassName(variant, className)}
      {...props}
    >
      {children}
    </Link>
  );
}

export function ActionButton({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ActionVariant;
}) {
  return (
    <button className={actionClassName(variant, className)} {...props}>
      {children}
    </button>
  );
}
