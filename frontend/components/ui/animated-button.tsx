"use client";

import { motion } from "framer-motion";
import type { HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AnimatedButtonProps = HTMLMotionProps<"button"> & {
  children: ReactNode;
  loading?: boolean;
};

export function AnimatedButton({
  children,
  className,
  loading,
  disabled,
  ...props
}: AnimatedButtonProps) {
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.01 }}
      whileTap={{ scale: 0.985 }}
      className={cn(
        "group relative inline-flex items-center justify-center overflow-hidden rounded-2xl border border-cyan-300/30 bg-[linear-gradient(135deg,#1d4ed8,#06b6d4)] px-5 py-3 text-sm font-medium text-white shadow-[0_16px_50px_-16px_rgba(6,182,212,0.85)] transition disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.4),transparent_45%)] opacity-0 transition duration-300 group-hover:opacity-100" />
      <span className="absolute inset-0 -translate-x-full bg-[linear-gradient(120deg,transparent,rgba(255,255,255,0.35),transparent)] transition duration-700 group-hover:translate-x-full" />
      <span className="relative flex items-center gap-2">
        {loading ? (
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Scanning
          </span>
        ) : (
          children
        )}
      </span>
    </motion.button>
  );
}
