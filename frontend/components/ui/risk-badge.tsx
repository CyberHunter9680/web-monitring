import { cn, formatClassificationTone } from "@/lib/utils";

const toneMap = {
  high: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/25",
  medium: "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/25",
  low: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/25"
};

export function RiskBadge({ classification }: { classification: string }) {
  const tone = formatClassificationTone(classification);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em]",
        toneMap[tone]
      )}
    >
      {classification}
    </span>
  );
}

