import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, HTMLAttributes } from "react";

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" }) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-primary text-primary-foreground hover:opacity-90",
        variant === "outline" && "border border-border bg-card hover:bg-muted",
        variant === "ghost" && "hover:bg-muted",
        className,
      )}
    />
  );
}
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn("rounded-xl border border-border bg-card p-5 shadow-sm", className)} />;
}
export function Badge({ className, ...p }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...p} className={cn("inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium", /\btext-/.test(className ?? "") ? "" : "text-muted-foreground", className)} />;
}
