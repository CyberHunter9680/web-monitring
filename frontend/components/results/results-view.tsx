"use client";

import { useEffect, useState } from "react";
import { ExportModal } from "@/components/results/export-modal";
import { ResultsTable } from "@/components/results/results-table";
import { GlassCard } from "@/components/ui/glass-card";
import { api } from "@/lib/api";
import { DeleteAllButton } from "@/components/results/delete-all-button";
import { ScanResult } from "@/types";
import { ShieldAlert, LoaderCircle } from "lucide-react";

interface ResultsViewProps {
  sessionId?: string;
}

export function ResultsView({ sessionId }: ResultsViewProps) {
  const [results, setResults] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchResults = async () => {
    try {
      setLoading(true);
      console.log(sessionId ? `Fetching results for session: ${sessionId}` : "Fetching all intelligence archives...");
      
      let data;
      if (sessionId) {
        data = await api.getSessionResults(sessionId);
      } else {
        data = await api.getResults();
      }
      
      console.log("Scan Response Data:", data);
      setResults(data.results || []);
    } catch (err) {
      console.error("Results Fetch Error:", err);
      setError("Failed to gather intelligence from the archives.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [sessionId]);


  const highRisk = results.filter((item) => item.classification === "High Risk").length;
  const suspicious = results.filter((item) => item.classification === "Suspicious").length;
  const averageScore = results.length
    ? Math.round(results.reduce((sum, item) => sum + item.riskScore, 0) / results.length)
    : 0;

  if (loading && results.length === 0) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center space-y-4">
        <LoaderCircle className="h-12 w-12 animate-spin text-primary" />
        <p className="text-sm text-foreground/70 animate-pulse">Decrypting Intelligence Archives...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm uppercase tracking-[0.3em] text-primary">Intelligence Archives</p>
          {sessionId && (
            <p className="text-xs text-foreground/70 font-mono">Viewing Session: {sessionId}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <ExportModal data={results} sessionId={sessionId} />
          <DeleteAllButton onDeleted={fetchResults} />
        </div>
      </section>

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-2xl border border-rose-400/20 bg-rose-400/5 text-rose-300 text-sm">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {results.length > 0 ? (
        <>
          <section className="grid gap-6 md:grid-cols-3">
            <GlassCard>
              <p className="text-sm uppercase tracking-[0.24em] text-foreground/70">Records</p>
              <p className="mt-3 text-4xl font-semibold">{results.length}</p>
            </GlassCard>
            <GlassCard>
              <p className="text-sm uppercase tracking-[0.24em] text-foreground/70">Critical Threats</p>
              <p className="mt-3 text-4xl font-semibold text-rose-300">{highRisk}</p>
            </GlassCard>
            <GlassCard>
              <p className="text-sm uppercase tracking-[0.24em] text-foreground/70">Threat Index</p>
              <p className="mt-3 text-4xl font-semibold text-cyan-300">{averageScore}</p>
              <p className="mt-2 text-sm text-foreground/70">{suspicious} suspicious patterns detected</p>
            </GlassCard>
          </section>

          <ResultsTable results={results} onUpdate={fetchResults} />
        </>
      ) : (
        <GlassCard className="flex min-h-[400px] flex-col items-center justify-center text-center">
          <div className="mb-4 rounded-full bg-foreground/5 p-6">
            <ShieldAlert className="h-12 w-12 text-foreground/40" />
          </div>
          <h3 className="text-xl font-semibold text-foreground">
            {sessionId ? "No results for this session" : "Archives Empty"}
          </h3>
          <p className="mt-2 max-w-md text-sm text-foreground/70">
            {sessionId 
              ? "The intelligence gatherer found no matching records for this specific scan ID." 
              : "No intelligence has been gathered yet. Initiate a scan from the dashboard to begin target acquisition."
            }
          </p>
          {sessionId && (
            <button 
              onClick={() => {
                window.location.href = '/results';
              }}
              className="mt-6 rounded-xl bg-primary/10 px-6 py-2 text-sm font-medium text-cyan-300 border border-primary/20 hover:bg-primary/20 transition-colors"
            >
              View Full Archives
            </button>
          )}
        </GlassCard>
      )}
    </div>
  );
}
