"use client";

import type { ChangeEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchCode, Upload, AlertTriangle } from "lucide-react";
import { AnimatedButton } from "@/components/ui/animated-button";
import { GlassCard } from "@/components/ui/glass-card";
import { api } from "@/lib/api";
import { ScanJob } from "@/types";

type ScanFormProps = {
  onJobUpdate: (job: ScanJob | null) => void;
};

export function ScanForm({ onJobUpdate }: ScanFormProps) {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const parsedUrls = useMemo(
    () =>
      value
        .split(/[\n,]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    [value]
  );

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const fileText = await file.text();
    const nextUrls = fileText
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    setValue((currentValue) => {
      const merged = [
        ...currentValue
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        ...nextUrls
      ];
      return Array.from(new Set(merged)).join("\n");
    });

    event.target.value = "";
  };

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const handleScan = async () => {
    if (!parsedUrls.length) return;
    
    try {
      setLoading(true);
      setError(null);

      // Generate a new sessionId for this scan
      const newSessionId = `session_${Date.now()}`;
      setSessionId(newSessionId);

      // Start scan
      const payload = await api.scan(parsedUrls, newSessionId);
      const finalJobId = payload.jobId;
      setActiveJobId(finalJobId);
      
      // Update parent immediately so progress card shows up
      onJobUpdate({
        id: finalJobId,
        status: "running",
        total: parsedUrls.length,
        completed: 0,
        progress: 0,
        results: [],
        errors: []
      });

      const eventSource = api.getProgressStream(finalJobId);

      eventSource.onmessage = (event) => {
        try {
          const nextJob = JSON.parse(event.data) as ScanJob;
          onJobUpdate(nextJob);

          if (nextJob.status === "completed" || nextJob.status === "cancelled") {
            eventSource.close();
            setLoading(false);
            const currentSessionId = newSessionId;
            setSessionId(null);
            setActiveJobId(null);
            if (nextJob.status === "completed") {
              router.push("/results");
            }
          }

          if (nextJob.status === "failed") {
            eventSource.close();
            setLoading(false);
            setSessionId(null);
            setActiveJobId(null);
            setError(nextJob.errors[0] || "Intelligence scan failed");
          }
        } catch (err) {
          console.error("Parse error", err);
        }
      };

      eventSource.onerror = () => {
        setError("Real-time intelligence feed interrupted. Results will still be saved.");
        setLoading(false);
        eventSource.close();
      };
    } catch (requestError) {
      console.error("API Error:", requestError);
      setError(requestError instanceof Error ? requestError.message : "Unable to reach Cyber-Intelligence Backend");
      setLoading(false);
    }
  };

  const handleStop = async () => {
    if (!activeJobId) return;
    try {
      await api.stopScan(activeJobId);
      setLoading(false);
      setSessionId(null);
      setActiveJobId(null);
    } catch (err) {
      console.error("Failed to stop scan", err);
    }
  };

  return (
    <GlassCard className="h-full">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm uppercase tracking-[0.3em] text-primary">Target Acquisition</p>
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-2 text-sm text-foreground/80">
            {parsedUrls.length} URL{parsedUrls.length === 1 ? "" : "s"} in queue
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.csv"
          className="hidden"
          onChange={handleFileUpload}
        />

        <div className="space-y-3">
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            rows={10}
            disabled={loading}
            className="w-full rounded-[24px] border border-foreground/10 bg-foreground/[0.03] px-5 py-4 text-sm text-foreground outline-none placeholder:text-foreground/50 focus:border-primary/60 disabled:opacity-50"
            placeholder="Enter URLs or upload a list to begin intelligence gathering..."
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground/80 transition hover:border-primary/30 hover:bg-primary/10 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Import Data (.txt / .csv)
            </button>

            {!loading ? (
              <AnimatedButton onClick={handleScan} disabled={!parsedUrls.length || loading}>
                <SearchCode className="h-4 w-4" />
                Launch Intelligence Scan
              </AnimatedButton>
            ) : (
              <button
                onClick={handleStop}
                className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-6 py-3 text-sm font-medium text-rose-600 dark:text-rose-300 transition hover:bg-rose-500/20"
              >
                <AlertTriangle className="h-4 w-4 animate-pulse" />
                Stop Intelligence Gathering
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-3 p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 text-rose-600 dark:text-rose-300 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
