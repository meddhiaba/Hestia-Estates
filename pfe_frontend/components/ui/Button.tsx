import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg" | "icon";

type ButtonStyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleOptions;

// Handles join classes.
function joinClasses(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-white hover:-translate-y-0.5 hover:bg-brand/90 hover:shadow-md",
  accent:
    "bg-brand-2 text-white hover:-translate-y-0.5 hover:bg-brand-2/90 hover:shadow-md",
  secondary:
    "border border-border bg-surface text-foreground hover:-translate-y-0.5 hover:bg-surface-2 hover:shadow-md",
  ghost:
    "bg-transparent text-foreground hover:bg-surface-2",
  danger:
    "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-10 rounded-xl px-4 text-sm",
  md: "h-11 rounded-xl px-4 text-sm",
  lg: "min-h-12 rounded-2xl px-4 py-3 text-sm",
  icon: "size-11 rounded-xl px-0 text-sm",
};

// Handles button styles.
export function buttonStyles({
  variant = "secondary",
  size = "md",
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}) {
  return joinClasses(
    "inline-flex items-center justify-center gap-2 font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60",
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && "w-full min-w-0",
    className,
  );
}

// Renders the button component.
export default function Button({
  type = "button",
  variant = "secondary",
  size = "md",
  fullWidth = false,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, fullWidth, className })}
      {...props}
    />
  );
}
