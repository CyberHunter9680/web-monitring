"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { MoonStar, ShieldCheck, SunMedium } from "lucide-react";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

import { useEffect, useState } from "react";

function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="h-11 w-11 rounded-2xl border border-foreground/10 bg-foreground/5" />;
  }

  return (
    <button
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="group relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 text-foreground/70 backdrop-blur-xl transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
      aria-label="Toggle theme"
      type="button"
    >
      <span className="absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_center,var(--primary)_0%,transparent_70%)] opacity-0 transition group-hover:opacity-20" />
      {resolvedTheme === "dark" ? <SunMedium className="h-5 w-5" /> : <MoonStar className="h-5 w-5" />}
    </button>
  );
}

function CursorFollower() {
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setPosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <>
      <motion.div
        animate={{ x: position.x - 12, y: position.y - 12 }}
        transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.5 }}
        className="pointer-events-none fixed left-0 top-0 z-[9999] h-6 w-6 rounded-full border border-cyan-400/50 mix-blend-difference"
      />
      <motion.div
        animate={{ x: position.x - 2, y: position.y - 2 }}
        transition={{ type: "spring", damping: 40, stiffness: 600, mass: 0.2 }}
        className="pointer-events-none fixed left-0 top-0 z-[9999] h-1 w-1 rounded-full bg-cyan-400 mix-blend-difference"
      />
    </>
  );
}

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/results", label: "Results" }
];

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden text-[var(--foreground)] selection:bg-[var(--primary)]/30">
      <CursorFollower />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-8 flex items-center justify-between gap-4 rounded-[28px] border border-foreground/10 bg-foreground/5 px-5 py-4 shadow-xl backdrop-blur-2xl">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--primary),var(--accent))] text-white shadow-lg"
            >
              <ShieldCheck className="h-6 w-6" />
            </motion.div>
            <div className="flex flex-col">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">ShieldScope AI</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-foreground/50">Advanced Cyber Intelligence & Fraud Detection System</p>
            </div>
          </div>

          <nav className="hidden items-center gap-2 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-4 py-2 text-sm text-foreground/70 transition hover:bg-foreground/10 hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <ThemeToggle />
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-12 border-t border-foreground/10 py-6 text-center">
          <p className="text-xs font-semibold tracking-wider text-foreground/50 uppercase">
            Developed by Abhishek Sharma
          </p>
        </footer>
      </div>
    </div>
  );
}
