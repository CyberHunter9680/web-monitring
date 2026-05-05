import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function GlassCard({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[28px] border border-black/5 dark:border-white/10 bg-[var(--card)] text-[var(--text)] p-6 shadow-xl backdrop-blur-2xl transition hover:-translate-y-1",
        className
      )}
      {...props}
    >
      <div className="pointer-events-none absolute inset-0 rounded-[28px] border border-cyan-300/12" />
      {children}
    </div>
  );
}

