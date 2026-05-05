import Link from "next/link";
import { BarChart3, Download, Radar, ShieldAlert, Zap } from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";

const features = [
  {
    icon: ShieldAlert,
    title: "Hybrid scoring"
  },
  {
    icon: Radar,
    title: "Signal extraction"
  },
  {
    icon: BarChart3,
    title: "Live results"
  },
  {
    icon: Zap,
    title: "Fast pipeline"
  }
];

const actions = [
  { href: "/", label: "New Scan", icon: ShieldAlert },
  { href: "/results", label: "View Results", icon: BarChart3 },
  { href: "/export", label: "Export Reports", icon: Download }
];

export function HeroPanel() {
  return (
    <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <GlassCard className="relative min-h-[340px] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.24),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.22),transparent_30%)]" />
        <div className="relative flex h-full flex-col justify-between gap-10">
          <div className="space-y-5">
            <div className="flex flex-wrap gap-3">
              {actions.map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  className="inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-400/10 px-4 py-3 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/20"
                >
                  <action.icon className="h-4 w-4" />
                  {action.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-3xl border border-white/10 bg-slate-950/30 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              >
                <feature.icon className="mb-3 h-5 w-5 text-cyan-300" />
                <h3 className="font-medium text-white">{feature.title}</h3>
              </div>
            ))}
          </div>
        </div>
      </GlassCard>

      <div className="grid gap-6">
        <GlassCard className="bg-[linear-gradient(180deg,rgba(2,6,23,0.88),rgba(8,47,73,0.75))] text-white">
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Signal coverage</p>
          <div className="mt-5 space-y-4">
            {["Domain age", "Contact validity", "Pricing anomalies", "Review sentiment"].map(
              (label, index) => (
              <div key={label} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>{label}</span>
                  <span className="text-slate-300">{80 + index * 5}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10">
                  <div
                    className="h-2 rounded-full bg-[linear-gradient(90deg,#38bdf8,#06b6d4,#22d3ee)]"
                    style={{ width: `${80 + index * 5}%` }}
                  />
                </div>
              </div>
              )
            )}
          </div>
        </GlassCard>

        <GlassCard>
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-400">Output modes</p>
          <div className="mt-4 grid gap-3">
            {["Live Progress", "PDF Report", "Excel Export"].map((mode) => (
              <button
                key={mode}
                type="button"
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-left text-sm font-medium text-slate-100 transition hover:border-cyan-300/30 hover:bg-cyan-400/10"
              >
                {mode}
              </button>
            ))}
          </div>
        </GlassCard>
      </div>
    </section>
  );
}
