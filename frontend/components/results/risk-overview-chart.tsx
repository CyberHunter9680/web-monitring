"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { GlassCard } from "@/components/ui/glass-card";
import { ScanResult } from "@/types";

const colors = {
  Safe: "#34d399",
  Suspicious: "#f59e0b",
  "High Risk": "#fb7185"
};

export function RiskOverviewChart({ results }: { results: ScanResult[] }) {
  const chartData = results.slice(0, 8).map((item) => ({
    name: item.websiteName,
    score: item.riskScore,
    classification: item.classification
  }));

  return (
    <GlassCard className="h-[380px]">
      <div className="mb-5">
        <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Risk score visualization</p>
        <h3 className="mt-2 text-2xl font-semibold">Top flagged websites</h3>
      </div>

      <ResponsiveContainer width="100%" height="88%">
        <BarChart data={chartData}>
          <CartesianGrid stroke="rgba(148,163,184,0.16)" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              background: "rgba(2, 6, 23, 0.88)",
              borderRadius: "18px",
              border: "1px solid rgba(125, 211, 252, 0.22)",
              color: "white"
            }}
          />
          <Bar dataKey="score" radius={[12, 12, 0, 0]}>
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={colors[entry.classification]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}

