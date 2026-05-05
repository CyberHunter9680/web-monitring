"use client";

import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, LoaderCircle, Map, Target } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { RiskBadge } from "@/components/ui/risk-badge";
import { ScanJob } from "@/types";

export function ScanProgress({ job }: { job: ScanJob | null }) {
  const topResult =
    job?.results?.length
      ? [...job.results].sort((left, right) => right.riskScore - left.riskScore)[0]
      : null;

  const Icon =
    job?.status === "completed" ? CheckCircle2 : job?.status === "failed" ? AlertTriangle : LoaderCircle;

  return (
    <GlassCard className="min-h-[220px]">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm uppercase tracking-[0.3em] text-primary">Intelligence Scan</p>
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-3">
            <Icon className={`h-5 w-5 ${job?.status === "running" ? "animate-spin text-primary" : "text-primary"}`} />
          </div>
        </div>

        {job?.status === "running" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-foreground/60">
               <Target className="h-3 w-3 text-rose-500 animate-pulse" />
               <span className="truncate">Scanning: {job.activeScanUrl || "Initializing..."}</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-primary/80 font-mono">
               <Map className="h-3 w-3" />
               <span>Crawled {job.pagesFound || 0} pages on this domain</span>
            </div>
          </div>
        )}

        <div className="rounded-[24px] border border-foreground/10 bg-foreground/5 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground/60">Current Risk Peak</span>
            <span className="text-3xl font-semibold text-foreground">{topResult?.riskScore ?? 0}</span>
          </div>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-foreground/10">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${topResult?.riskScore ?? 0}%` }}
              transition={{ type: "spring", stiffness: 90, damping: 18 }}
              className="h-full rounded-full bg-[linear-gradient(90deg,#0ea5e9,#2563eb,#60a5fa)]"
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <div className="flex items-center justify-between rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-3">
            <span className="text-sm text-foreground/80">Status</span>
            <RiskBadge classification={topResult?.classification ?? "Safe"} />
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground/80 md:min-w-[180px]">
            <span>Batch Progress</span>
            <span>{job?.progress ?? 0}%</span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-foreground/50">Target URLs</p>
            <p className="mt-2 text-xl font-semibold">{job?.total ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-foreground/50">Analyzed</p>
            <p className="mt-2 text-xl font-semibold text-primary">{job?.completed ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-foreground/50">Suspicious</p>
            <p className="mt-2 text-xl font-semibold text-rose-500">
              {job?.results.filter(r => r.classification !== 'Safe').length || 0}
            </p>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
