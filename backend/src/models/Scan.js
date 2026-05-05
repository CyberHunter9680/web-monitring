import mongoose from "mongoose";

const scanSchema = new mongoose.Schema(
  {
    jobId: { type: String, index: true },
    url: { type: String, required: true },
    websiteName: { type: String, required: true },
    normalizedUrl: { type: String, required: true },
    trustScore: { type: Number, default: 0 },
    riskScore: { type: Number, required: true },
    classification: {
      type: String,
      enum: ["Safe", "Suspicious", "High Risk"],
      required: true
    },
    confidence: { type: String, default: "LOW" },
    confidenceBreakdown: { type: mongoose.Schema.Types.Mixed, default: null },
    reasons: [{ type: String }],
    evidenceSummary: [{ type: String }],
    evidenceIds: [{ type: String }],
    features: { type: mongoose.Schema.Types.Mixed, default: {} },
    aiPrediction: { type: mongoose.Schema.Types.Mixed, default: {} },
    ruleScore: { type: Number, default: 0 },
    ipAddress: { type: String, default: null },
    pages: [{ type: mongoose.Schema.Types.Mixed }],
    emails: [{ type: String }],
    phoneNumbers: [{ type: String }],
    redirects: [{ type: String }],
    suspiciousScripts: [{ type: String }],
    externalLinks: [{ type: String }],
    screenshotPath: { type: String, default: null },
    screenshots: [
      {
        url: String,
        path: String,
        absolutePath: String
      }
    ],
    skippedUrls: [{ type: String }],
    crimeCategories: [{ type: String }],
    strongSignalCount: { type: Number, default: 0 },
    moderateSignalCount: { type: Number, default: 0 },
    safeContextDetected: { type: Boolean, default: false },
    pdfReportPath: { type: String, default: null },
    status: { type: String, default: "completed" },
    scannedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export const ScanModel = mongoose.models.Scan || mongoose.model("Scan", scanSchema);

