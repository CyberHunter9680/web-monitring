"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { api } from "@/lib/api";

export default function ExportPage() {
  const [pdfLink, setPdfLink] = useState<string | null>(null);
  const [excelLink, setExcelLink] = useState<string | null>(null);
  const [loading, setLoading] = useState<"pdf" | "excel" | null>(null);

  const handleGenerate = async (format: "pdf" | "excel") => {
    setLoading(format);
    const data = await api.exportResults(format);
    const fullLink = `${api.baseUrl.replace(/\/api$/, "")}${data.downloadUrl}`;

    if (format === "pdf") {
      setPdfLink(fullLink);
    } else {
      setExcelLink(fullLink);
    }

    setLoading(null);
  };

  return (
    <div className="space-y-6">
      <section className="flex items-center justify-between">
        <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Export</p>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <GlassCard className="min-h-[220px]">
          <FileText className="h-8 w-8 text-cyan-300" />
          <h3 className="mt-5 text-2xl font-semibold">PDF</h3>
          <button
            type="button"
            onClick={() => handleGenerate("pdf")}
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-100"
          >
            <Download className="h-4 w-4" />
            {loading === "pdf" ? "Generating PDF..." : "Generate PDF"}
          </button>
          {pdfLink ? (
            <a
              href={pdfLink}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 text-sm text-emerald-300"
            >
              Open PDF
            </a>
          ) : null}
        </GlassCard>

        <GlassCard className="min-h-[220px]">
          <FileSpreadsheet className="h-8 w-8 text-cyan-300" />
          <h3 className="mt-5 text-2xl font-semibold">Excel</h3>
          <button
            type="button"
            onClick={() => handleGenerate("excel")}
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-100"
          >
            <Download className="h-4 w-4" />
            {loading === "excel" ? "Generating Excel..." : "Generate Excel"}
          </button>
          {excelLink ? (
            <a
              href={excelLink}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 text-sm text-emerald-300"
            >
              Open Excel
            </a>
          ) : null}
        </GlassCard>
      </section>
    </div>
  );
}
