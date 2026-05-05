"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { AnimatedButton } from "@/components/ui/animated-button";
import { ScanResult } from "@/types";
import { api } from "@/lib/api";

export function ExportModal({ data, sessionId }: { data: ScanResult[]; sessionId?: string }) {
  const [open, setOpen] = useState(false);
  const [downloadLink, setDownloadLink] = useState<string | null>(null);
  const [loading, setLoading] = useState<"pdf" | "excel" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async (format: "pdf" | "excel") => {
    if (data.length === 0) {
      setError("No data to export");
      return;
    }
    
    console.log("Export Data:", data);
    setError(null);
    setLoading(format);
    
    try {
      const payload = await api.exportResults(format, sessionId);
      setDownloadLink(`${api.baseUrl.replace(/\/api$/, "")}${payload.downloadUrl}`);
    } catch (err) {
      setError("Failed to generate export");
    } finally {
      setLoading(null);
    }
  };

  return (
    <>
      <AnimatedButton onClick={() => { setOpen(true); setError(null); }}>
        <Download className="h-4 w-4" />
        Export
      </AnimatedButton>

      <AnimatePresence>
        {open ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              className="w-full max-w-lg rounded-[32px] border border-white/10 bg-slate-950/90 p-7 text-white shadow-[0_45px_120px_-50px_rgba(34,211,238,0.55)]"
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Export</p>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-2xl border border-white/10 p-2 text-slate-300 transition hover:bg-white/10"
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <button
                  onClick={() => handleExport("pdf")}
                  className="rounded-[24px] border border-foreground/10 bg-foreground/5 p-5 text-left transition hover:border-primary/35 hover:bg-primary/10"
                  type="button"
                >
                  <FileText className="h-6 w-6 text-primary" />
                  <h4 className="mt-4 text-lg font-medium">PDF</h4>
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-primary">
                    {loading === "pdf" ? "Generating..." : "Generate PDF"}
                  </p>
                </button>

                <button
                  onClick={() => handleExport("excel")}
                  className="rounded-[24px] border border-foreground/10 bg-foreground/5 p-5 text-left transition hover:border-primary/35 hover:bg-primary/10"
                  type="button"
                >
                  <FileSpreadsheet className="h-6 w-6 text-primary" />
                  <h4 className="mt-4 text-lg font-medium">Excel</h4>
                  <p className="mt-3 text-xs uppercase tracking-[0.24em] text-primary">
                    {loading === "excel" ? "Generating..." : "Generate Excel"}
                  </p>
                </button>
              </div>

              {error ? (
                <div className="mt-4 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-500">
                  {error}
                </div>
              ) : null}

              {downloadLink ? (
                <a
                  href={downloadLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200"
                >
                  <Download className="h-4 w-4" />
                  Open File
                </a>
              ) : null}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
