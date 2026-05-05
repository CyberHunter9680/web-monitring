"use client";

import Link from "next/link";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { RiskBadge } from "@/components/ui/risk-badge";
import { formatScore } from "@/lib/utils";
import { ScanResult } from "@/types";
import { api } from "@/lib/api";

import { useRouter } from "next/navigation";

export function ResultsTable({ 
  results, 
  onUpdate 
}: { 
  results: ScanResult[]; 
  onUpdate?: () => void;
}) {
  const router = useRouter();

  return (
    <GlassCard>
      <div className="mb-5 flex items-center justify-between gap-4">
        <p className="text-sm uppercase tracking-[0.3em] text-primary">Suspicious Websites</p>
        <div className="rounded-2xl border border-foreground/10 bg-foreground/5 px-4 py-2 text-sm text-slate-300">
          {results.length} result{results.length === 1 ? "" : "s"}
        </div>
      </div>

      <div className="overflow-hidden rounded-[24px] border border-foreground/10">
        <table className="min-w-full divide-y divide-white/10 text-left text-sm">
          <thead className="bg-slate-950/50 text-slate-300">
            <tr>
              <th className="px-4 py-4 font-medium w-12">#</th>
              <th className="px-4 py-4 font-medium">Website</th>
              <th className="px-4 py-4 font-medium text-center">Risk Score</th>
              <th className="px-4 py-4 font-medium">Status</th>
              <th className="px-4 py-4 font-medium">Intelligence Log</th>
              <th className="px-4 py-4 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {results.map((result, index) => (
              <tr key={result.id} className="bg-white/4 transition hover:bg-cyan-400/6">
                <td className="px-4 py-4 text-foreground/50 font-mono">{results.length - index}</td>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl border border-foreground/10 bg-white/6 p-2">
                      <ShieldAlert className="h-4 w-4 text-cyan-300" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-100">{result.websiteName}</p>
                      <p className="text-xs text-foreground/70">{result.normalizedUrl}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4 font-semibold text-center">{formatScore(result.riskScore)}</td>
                <td className="px-4 py-4">
                  <RiskBadge classification={result.classification} />
                </td>
                <td className="max-w-xs px-4 py-4 text-slate-300">
                  <ul className="space-y-1 text-[10px]">
                    {(result.reasons.length ? result.reasons.slice(0, 2) : ["Intelligence scan completed"]).map((reason) => (
                      <li key={reason} className="truncate">• {reason}</li>
                    ))}
                  </ul>
                </td>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/results/${result.id}`}
                      className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-primary/10 px-4 py-2 text-xs text-cyan-100 transition hover:bg-primary/20"
                    >
                      Audit
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    <button
                      onClick={async () => {
                        if (confirm("Delete this record from archives?")) {
                          await api.deleteResult(result.id);
                          if (onUpdate) onUpdate();
                          else router.refresh();
                        }
                      }}
                      className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-rose-400/10 px-4 py-2 text-xs text-rose-300 transition hover:bg-rose-400/20"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}
