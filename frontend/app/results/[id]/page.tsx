"use client";

import React, { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { CyberIntelligenceDashboard } from "@/components/detail/cyber-intelligence-dashboard";
import { ResultsView } from "@/components/results/results-view";
import { api } from "@/lib/api";
import { ScanResult } from "@/types";
import { LoaderCircle } from "lucide-react";

export default function ResultsDetailOrSessionPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = React.use(params);
  const id = resolvedParams.id;

  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id.startsWith("session_")) {
      api.getResult(id)
        .then((data) => {
          setResult(data.result);
          setLoading(false);
        })
        .catch(() => {
          setError(true);
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, [id]);

  if (id.startsWith("session_")) {
    return <ResultsView sessionId={id} />;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="h-12 w-12 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (error || !result) {
    return notFound();
  }

  return <CyberIntelligenceDashboard result={result} />;
}
