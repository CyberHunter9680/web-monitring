export type ScanResult = {
  id: string;
  jobId: string;
  url: string;
  normalizedUrl: string;
  websiteName: string;
  trustScore: number;
  riskScore: number;
  classification: "Safe" | "Suspicious" | "High Risk";
  confidence?: string;
  reasons: string[];
  evidenceSummary: string[];
  features: Record<string, number>;
  aiPrediction: {
    risk_score: number;
    classification: string;
    model: string;
    metrics?: {
      accuracy?: number;
      rows?: number;
    };
  };
  ruleScore: number;
  screenshotPath: string | null;
  screenshots?: Array<{ url: string; path: string; absolutePath: string }>;
  pdfReportPath: string | null;
  ipAddress?: string;
  pages?: Array<{
    url: string;
    title: string;
    isSuspicious: boolean;
    suspicionIssues: string[];
    phoneNumbers: string[];
    emails: string[];
    status: number;
  }>;
  emails?: string[];
  phoneNumbers?: string[];
  redirects?: string[];
  suspiciousScripts?: string[];
  externalLinks?: string[];
  evidence?: EvidenceItem[];
  createdAt?: string;
  crimeCategories?: string[];
  strongSignalCount?: number;
  moderateSignalCount?: number;
  safeContextDetected?: boolean;
  skippedUrls?: string[];
  confidenceBreakdown?: {
    complaint_match: number;
    payment_fraud: number;
    behavior_pattern: number;
    trust_validation: number;
    cluster_match: number;
  };
};

export type EvidenceItem = {
  id: string;
  type: string;
  label: string;
  content: string;
  source: string;
};

export type ScanJob = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  total: number;
  completed: number;
  progress: number;
  activeScanUrl?: string | null;
  pagesFound?: number;
  results: ScanResult[];
  errors: string[];
};

export type AutoScanStatus = {
  status: "idle" | "running" | "stopped";
  currentUrl: string | null;
  nextUrl: string | null;
  totalScanned: number;
  skipped: number;
  discovered: number;
  queueSize: number;
  lastScannedIndex: number;
  errors: string[];
};
