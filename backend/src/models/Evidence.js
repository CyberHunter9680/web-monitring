import mongoose from "mongoose";

const evidenceSchema = new mongoose.Schema(
  {
    scanId: { type: String, index: true },
    url: { type: String, required: true },
    type: { type: String, required: true },
    label: { type: String, required: true },
    content: { type: String, required: true },
    source: { type: String, default: "scanner" }
  },
  { timestamps: true }
);

export const EvidenceModel =
  mongoose.models.Evidence || mongoose.model("Evidence", evidenceSchema);

