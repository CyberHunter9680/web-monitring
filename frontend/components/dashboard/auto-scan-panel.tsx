"use client";

import { useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  RotateCcw,
  Globe,
  CheckCircle2,
  SkipForward,
  List,
  AlertTriangle,
  Loader2,
  ChevronRight,
  Wifi,
  Zap,
  Upload
} from "lucide-react";
import * as xlsx from "xlsx";
import { GlassCard } from "@/components/ui/glass-card";
import { api } from "@/lib/api";
import { AutoScanStatus } from "@/types";

const defaultStatus: AutoScanStatus = {
  status: "idle",
  currentUrl: null,
  nextUrl: null,
  totalScanned: 0,
  skipped: 0,
  discovered: 0,
  queueSize: 0,
  lastScannedIndex: -1,
  errors: []
};

export function AutoScanPanel() {
  const [status, setStatus] = useState<AutoScanStatus>(defaultStatus);
  const [loading, setLoading] = useState(false);
  const [customUrls, setCustomUrls] = useState("");
  const [showAddUrls, setShowAddUrls] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Connect to SSE on mount
  useEffect(() => {
    connectSSE();
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  const connectSSE = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    const es = api.getAutoScanProgressStream();
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as AutoScanStatus;
        setStatus(data);
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };
    es.onerror = () => {
      // Reconnect after 3s
      setTimeout(connectSSE, 3000);
    };
    eventSourceRef.current = es;
  };

  const handleStart = async () => {
    try {
      setLoading(true);
      await api.startAutoScan();
    } catch (err) {
      console.error("Start error", err);
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    try {
      setLoading(true);
      await api.stopAutoScan();
    } catch (err) {
      console.error("Stop error", err);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!confirm("This will reset all auto-scan progress. Are you sure?")) return;
    try {
      setLoading(true);
      await api.resetAutoScan();
    } catch (err) {
      console.error("Reset error", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUrls = async () => {
    const urls = customUrls
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (!urls.length) return;
    try {
      setLoading(true);
      await api.addUrlsToAutoQueue(urls);
      setCustomUrls("");
      setShowAddUrls(false);
    } catch (err) {
      console.error("Add URLs error", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const data = event.target?.result;
          let newUrls: string[] = [];

          if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
            const text = data as string;
            newUrls = text.split(/[\n,]+/).map(u => u.trim()).filter(Boolean);
          } else if (file.name.endsWith('.xlsx')) {
            const workbook = xlsx.read(data, { type: 'binary' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const json = xlsx.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
            
            json.forEach(row => {
              row.forEach(cell => {
                if (typeof cell === 'string') {
                  const val = cell.trim();
                  if (val.startsWith('http://') || val.startsWith('https://')) {
                    newUrls.push(val);
                  } else if (val.includes('.') && !val.includes(' ')) {
                    newUrls.push(`https://${val}`);
                  }
                }
              });
            });
          }

          if (newUrls.length > 0) {
            await api.addUrlsToAutoQueue(newUrls);
            alert(`Added ${newUrls.length} URLs from file.`);
            setShowAddUrls(false);
          } else {
            alert("No valid URLs found in file.");
          }
        } catch (err) {
          console.error("File parse error", err);
          alert("Error parsing file.");
        } finally {
          setLoading(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      };

      if (file.name.endsWith('.xlsx')) {
        reader.readAsBinaryString(file);
      } else {
        reader.readAsText(file);
      }
    } catch (err) {
      console.error("File read error", err);
      setLoading(false);
    }
  };

  const isRunning = status.status === "running";
  const isStopped = status.status === "stopped";
  const isIdle = status.status === "idle";

  const statusColor = isRunning
    ? "text-emerald-500 dark:text-emerald-400"
    : isStopped
    ? "text-amber-500 dark:text-amber-400"
    : "text-foreground/50";

  const statusLabel = isRunning ? "Running" : isStopped ? "Stopped" : "Idle";

  return (
    <GlassCard className="h-full">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <p className="text-sm uppercase tracking-[0.3em] text-primary">
            Automated Intelligence Engine
          </p>
          <div className="flex items-center gap-2">
            <div
              className={`h-2 w-2 rounded-full ${isRunning ? "bg-emerald-500 animate-pulse" : isStopped ? "bg-amber-500" : "bg-foreground/40"}`}
            />
            <span className={`text-xs font-bold uppercase ${statusColor}`}>{statusLabel}</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 p-3 text-center">
            <CheckCircle2 className="mb-1 h-4 w-4 text-emerald-500" />
            <p className="text-2xl font-bold text-foreground">{status.totalScanned}</p>
            <p className="text-[9px] uppercase tracking-wider text-foreground/50">Scanned</p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 p-3 text-center">
            <List className="mb-1 h-4 w-4 text-primary" />
            <p className="text-2xl font-bold text-foreground">{status.queueSize}</p>
            <p className="text-[9px] uppercase tracking-wider text-foreground/50">In Queue</p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 p-3 text-center">
            <SkipForward className="mb-1 h-4 w-4 text-amber-500" />
            <p className="text-2xl font-bold text-foreground">{status.skipped}</p>
            <p className="text-[9px] uppercase tracking-wider text-foreground/50">Skipped</p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 p-3 text-center">
            <Zap className="mb-1 h-4 w-4 text-violet-500" />
            <p className="text-2xl font-bold text-foreground">{(status as any).discovered ?? 0}</p>
            <p className="text-[9px] uppercase tracking-wider text-foreground/50">Discovered</p>
          </div>
        </div>

        {/* Current Scan */}
        <div className="space-y-2">
          <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4">
            <div className="mb-2 flex items-center gap-2">
              {isRunning ? (
                <Loader2 className="h-3 w-3 animate-spin text-primary" />
              ) : (
                <Wifi className="h-3 w-3 text-foreground/40" />
              )}
              <span className="text-[9px] uppercase tracking-[0.2em] text-foreground/50">
                Currently Scanning
              </span>
            </div>
            <p
              className={`truncate font-mono text-sm ${status.currentUrl ? "text-primary" : "text-foreground/40 italic"}`}
            >
              {status.currentUrl || "— No active scan —"}
            </p>
          </div>

          {status.nextUrl && (
            <div className="rounded-2xl border border-foreground/5 bg-foreground/5 p-3">
              <div className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3 text-foreground/40 shrink-0" />
                <span className="text-[9px] uppercase tracking-[0.2em] text-foreground/40 shrink-0">
                  Next
                </span>
                <p className="truncate font-mono text-xs text-foreground/60">{status.nextUrl}</p>
              </div>
            </div>
          )}
        </div>

        {/* Control Buttons */}
        <div className="flex flex-wrap gap-3">
          {!isRunning ? (
            <button
              onClick={handleStart}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-5 py-3 text-sm font-bold text-emerald-600 dark:text-emerald-400 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {isStopped ? "Resume Auto Scan" : "Start Auto Scan"}
            </button>
          ) : (
            <button
              onClick={handleStop}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/15 px-5 py-3 text-sm font-bold text-rose-600 dark:text-rose-400 transition hover:bg-rose-500/25 disabled:opacity-50"
            >
              <Square className="h-4 w-4" />
              Stop Auto Scan
            </button>
          )}

          <button
            onClick={() => setShowAddUrls((p) => !p)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-2xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-medium text-primary transition hover:bg-primary/20 disabled:opacity-50"
          >
            <List className="h-4 w-4" />
            Add URLs
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-2xl border border-blue-500/20 bg-blue-500/10 px-4 py-3 text-sm font-medium text-blue-500 transition hover:bg-blue-500/20 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            Upload File
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            accept=".csv,.txt,.xlsx" 
            className="hidden" 
          />

          <button
            onClick={handleReset}
            disabled={loading || isRunning}
            className="inline-flex items-center gap-2 rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground/60 transition hover:bg-foreground/10 disabled:opacity-30"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>

        {/* Add URLs Textarea */}
        {showAddUrls && (
          <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <p className="text-xs text-foreground/60">
              Add custom URLs to the queue (one per line or comma-separated):
            </p>
            <textarea
              value={customUrls}
              onChange={(e) => setCustomUrls(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/40 outline-none"
              placeholder="https://example.com&#10;https://another-site.com"
            />
            <button
              onClick={handleAddUrls}
              disabled={!customUrls.trim() || loading}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/20 px-4 py-2 text-sm font-medium text-primary transition hover:bg-primary/30 disabled:opacity-40"
            >
              Add to Queue
            </button>
          </div>
        )}

        {/* Recent Errors */}
        {status.errors.length > 0 && (
          <div className="rounded-2xl border border-rose-500/15 bg-rose-500/5 p-4">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              <span className="text-xs font-semibold uppercase tracking-wider text-rose-500">
                Recent Errors
              </span>
            </div>
            <div className="space-y-1">
              {status.errors.map((err, i) => (
                <p key={i} className="truncate font-mono text-[10px] text-rose-400">
                  {err}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Resume notice */}
        {(isStopped || isIdle) && status.lastScannedIndex >= 0 && (
          <div className="rounded-2xl border border-primary/10 bg-primary/5 p-3 text-xs text-foreground/60">
            <span className="text-primary font-semibold">Resume point saved</span> — Will resume
            from URL #{status.lastScannedIndex + 2} ({status.queueSize} remaining in queue)
          </div>
        )}
      </div>
    </GlassCard>
  );
}
