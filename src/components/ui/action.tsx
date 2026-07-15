import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type ActionVariant = "primary" | "secondary" | "quiet" | "danger";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium outline-none transition-[background-color,color,border-color,transform,opacity] duration-[180ms] focus-visible:ring-4 focus-visible:ring-focus-ring disabled:pointer-events-none disabled:opacity-45 active:translate-y-px";

const variants: Record<ActionVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary:
    "border border-border-strong bg-background text-ink hover:bg-surface",
  quiet: "bg-transparent text-ink-secondary hover:bg-surface hover:text-ink",
  danger: "bg-danger text-white hover:opacity-90",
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
