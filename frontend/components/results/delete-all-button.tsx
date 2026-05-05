"use client";

import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteAllButton({ onDeleted }: { onDeleted?: () => void }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDeleteAll = async () => {
    if (!window.confirm("Are you sure you want to delete all intelligence records? This action cannot be undone.")) {
      return;
    }

    try {
      setLoading(true);
      await api.deleteAllResults();
      if (onDeleted) onDeleted();
      else router.refresh();
    } catch (err) {
      console.error("Failed to delete all results", err);
      alert("Failed to clear archives");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDeleteAll}
      disabled={loading}
      className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-2.5 text-sm font-medium text-rose-300 transition hover:bg-rose-400/20 disabled:opacity-50"
    >
      <Trash2 className={`h-4 w-4 ${loading ? 'animate-pulse' : ''}`} />
      {loading ? "Clearing..." : "Delete All Archives"}
    </button>
  );
}
