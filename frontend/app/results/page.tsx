"use client";

import { useSearchParams } from "next/navigation";
import { ResultsView } from "@/components/results/results-view";

export default function ResultsPage() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId") || searchParams.get("jobId") || undefined;
  
  return <ResultsView sessionId={sessionId} />;
}
