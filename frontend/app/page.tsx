"use client";

import { useEffect, useState } from "react";
import { ScanForm } from "@/components/dashboard/scan-form";
import { ScanProgress } from "@/components/dashboard/scan-progress";
import { AutoScanPanel } from "@/components/dashboard/auto-scan-panel";
import { ScanJob } from "@/types";
import { api } from "@/lib/api";
import { Bot, Crosshair, ShieldCheck, ShieldAlert, AlertTriangle, FileSearch, Link2Off } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";

function DashboardMetrics() {
  const [stats, setStats] = useState({ total: 0, highRisk: 0, suspicious: 0, safe: 0, skipped: 0 });

  useEffect(() => {
    api.getResults().then(data => {
      const results = data.results || [];
      let total = results.length;
      let highRisk = 0, suspicious = 0, safe = 0, skipped = 0;
      results.forEach((r: any) => {
         if (r.classification === "High Risk") highRisk++;
         else if (r.classification === "Suspicious") suspicious++;
         else safe++;
         if (r.skippedUrls) skipped += r.skippedUrls.length;
      });
      setStats({ total, highRisk, suspicious, safe, skipped });
    }).catch(console.error);
  }, []);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <GlassCard className="p-4 flex flex-col items-center justify-center text-center transition-all hover:scale-[1.02]">
        <FileSearch className="h-5 w-5 text-primary mb-2 opacity-80" />
        <p className="text-[10px] uppercase tracking-widest text-foreground/50">Total Scanned</p>
        <p className="text-2xl font-bold mt-1 text-foreground">{stats.total}</p>
      </GlassCard>
      <GlassCard className="p-4 flex flex-col items-center justify-center text-center border-b-4 border-b-rose-500 bg-rose-500/5 transition-all hover:scale-[1.02]">
        <ShieldAlert className="h-5 w-5 text-rose-500 mb-2" />
        <p className="text-[10px] uppercase tracking-widest text-foreground/50">High Risk</p>
        <p className="text-2xl font-bold mt-1 text-rose-500">{stats.highRisk}</p>
      </GlassCard>
      <GlassCard className="p-4 flex flex-col items-center justify-center text-center border-b-4 border-b-amber-500 bg-amber-500/5 transition-all hover:scale-[1.02]">
        <AlertTriangle className="h-5 w-5 text-amber-500 mb-2" />
        <p className="text-[10px] uppercase tracking-widest text-foreground/50">Suspicious</p>
        <p className="text-2xl font-bold mt-1 text-amber-500">{stats.suspicious}</p>
      </GlassCard>
      <GlassCard className="p-4 flex flex-col items-center justify-center text-center border-b-4 border-b-emerald-500 bg-emerald-500/5 transition-all hover:scale-[1.02]">
        <ShieldCheck className="h-5 w-5 text-emerald-500 mb-2" />
        <p className="text-[10px] uppercase tracking-widest text-foreground/50">Safe</p>
        <p className="text-2xl font-bold mt-1 text-emerald-500">{stats.safe}</p>
      </GlassCard>
      <GlassCard className="p-4 flex flex-col items-center justify-center text-center transition-all hover:scale-[1.02]">
        <Link2Off className="h-5 w-5 text-foreground/40 mb-2" />
        <p className="text-[10px] uppercase tracking-widest text-foreground/50">Skipped URLs</p>
        <p className="text-2xl font-bold mt-1 text-foreground/70">{stats.skipped}</p>
      </GlassCard>
    </div>
  );
}

type Mode = "manual" | "auto";

export default function DashboardPage() {
  const [mode, setMode] = useState<Mode>("manual");
  const [job, setJob] = useState<ScanJob | null>(null);

  // Hydrate from localStorage and sync
  useEffect(() => {
    const saved = localStorage.getItem("active_scan_job");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.status === "running") {
          setJob(parsed);
          const eventSource = api.getProgressStream(parsed.id);

          eventSource.onmessage = (event) => {
            try {
              const nextJob = JSON.parse(event.data);
              if (
                nextJob.status === "completed" ||
                nextJob.status === "failed" ||
                nextJob.status === "cancelled"
              ) {
                eventSource.close();
                setJob(null);
                localStorage.removeItem("active_scan_job");
              } else {
                setJob(nextJob);
                localStorage.setItem("active_scan_job", JSON.stringify(nextJob));
              }
            } catch (e) {
              console.error("Failed to parse SSE event", e);
            }
          };

          eventSource.onerror = () => {
            eventSource.close();
            setJob(null);
            localStorage.removeItem("active_scan_job");
          };
        } else {
          localStorage.removeItem("active_scan_job");
        }
      } catch (e) {
        console.error("Failed to restore scan session", e);
        localStorage.removeItem("active_scan_job");
      }
    }
  }, []);

  const handleJobUpdate = (nextJob: ScanJob | null) => {
    setJob(nextJob);
    if (nextJob && nextJob.status === "running") {
      localStorage.setItem("active_scan_job", JSON.stringify(nextJob));
    } else {
      localStorage.removeItem("active_scan_job");
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Toggle */}
      <div className="flex items-center gap-1 rounded-2xl border border-foreground/10 bg-foreground/5 p-1 w-fit">
        <button
          onClick={() => setMode("manual")}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
            mode === "manual"
              ? "bg-primary/20 text-primary border border-primary/30"
              : "text-foreground/60 hover:text-foreground"
          }`}
        >
          <Crosshair className="h-4 w-4" />
          Manual Mode
        </button>
        <button
          onClick={() => setMode("auto")}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
            mode === "auto"
              ? "bg-emerald-400/20 text-emerald-500 dark:text-emerald-300 border border-emerald-400/30"
              : "text-foreground/60 hover:text-foreground"
          }`}
        >
          <Bot className="h-4 w-4" />
          Auto Mode
        </button>
      </div>

      <DashboardMetrics />

      {/* Panels */}
      <section className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
        {mode === "manual" ? (
          <>
            <ScanForm onJobUpdate={handleJobUpdate} />
            <ScanProgress job={job} />
          </>
        ) : (
          <>
            <AutoScanPanel />
            <div className="flex flex-col justify-center rounded-[28px] border border-dashed border-emerald-400/30 bg-emerald-400/5 p-8 text-center">
              <Bot className="mx-auto mb-4 h-12 w-12 text-emerald-500/60 dark:text-emerald-400/60" />
              <p className="text-base font-semibold text-emerald-600 dark:text-emerald-300">Auto Intelligence Mode</p>
              <p className="mt-2 text-sm text-foreground/70 leading-relaxed">
                The engine scans websites automatically from the queue, one at a time.
                Results appear in the{" "}
                <a href="/results" className="text-primary underline underline-offset-2">
                  Results Archive
                </a>
                .
              </p>
              <div className="mt-6 space-y-2 text-left">
                {[
                  "One website scanned at a time",
                  "Never scans the same URL twice",
                  "Automatically resumes from last position",
                  "All results saved to archive",
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2 text-xs text-foreground/60">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
