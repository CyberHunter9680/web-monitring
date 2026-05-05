import { ScanJob, ScanResult } from "@/types";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {})
      },
      cache: "no-store"
    });
  } catch (error) {
    throw new Error(
      error instanceof Error ? `API Error: ${error.message}` : "API Error: Unable to reach backend"
    );
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || "Request failed");
  }

  return response.json() as Promise<T>;
}

export const api = {
  baseUrl: API_URL,

  async scan(urls: string[] | string, sessionId?: string) {
    return request<{ success: boolean; jobId: string; sessionId: string; total: number }>("/scan", {
      method: "POST",
      body: JSON.stringify({
        ...(Array.isArray(urls) ? { urls } : { url: urls }),
        sessionId
      })
    });
  },

  async stopScan(jobId: string) {
    return request<{ success: boolean }>(`/jobs/${jobId}`, {
      method: "DELETE"
    });
  },

  async getResults() {
    return request<{ success: boolean; count: number; results: ScanResult[] }>("/results");
  },

  async getSessionResults(sessionId: string) {
    return request<{ success: boolean; results: ScanResult[] }>(`/results/session/${sessionId}`);
  },

  async getResult(id: string) {
    return request<{ success: boolean; result: ScanResult }>(`/results/${id}`);
  },

  async exportResults(format: "pdf" | "excel", sessionId?: string) {
    const query = sessionId ? `?format=${format}&sessionId=${sessionId}` : `?format=${format}`;
    return request<{ success: boolean; format: string; downloadUrl: string }>(
      `/export${query}`
    );
  },

  getProgressStream(jobId: string) {
    return new EventSource(`${API_URL}/progress/${jobId}`);
  },

  async getReportDownloadUrl(id: string) {
    return request<{ success: boolean; downloadUrl: string }>(`/report/${id}`);
  },

  async deleteResult(id: string) {
    return request<{ success: boolean; message: string }>(`/results/${id}`, {
      method: "DELETE"
    });
  },

  async deleteAllResults() {
    return request<{ success: boolean; message: string }>("/results/all", {
      method: "DELETE"
    });
  },

  async getLiveJob(jobId: string): Promise<ScanJob | null> {
    try {
      const data = await request<{ success: boolean; count: number; results: ScanResult[] }>(
        `/results?jobId=${encodeURIComponent(jobId)}`
      );
      return {
        id: jobId,
        status: "completed",
        total: data.count,
        completed: data.count,
        progress: 100,
        results: data.results,
        errors: []
      };
    } catch {
      return null;
    }
  },

  // --- Auto Scan API ---
  async startAutoScan() {
    return request<{ success: boolean; message: string }>("/auto-scan/start", { method: "POST" });
  },

  async stopAutoScan() {
    return request<{ success: boolean; message: string }>("/auto-scan/stop", { method: "POST" });
  },

  async getAutoScanStatus() {
    return request<AutoScanStatus>("/auto-scan/status");
  },

  async addUrlsToAutoQueue(urls: string[]) {
    return request<{ success: boolean; added: number; queueSize: number }>("/auto-scan/add-urls", {
      method: "POST",
      body: JSON.stringify({ urls })
    });
  },

  async resetAutoScan() {
    return request<{ success: boolean; message: string }>("/auto-scan/reset", { method: "POST" });
  },

  getAutoScanProgressStream() {
    return new EventSource(`${API_URL}/auto-scan/progress`);
  }
};
