import mongoose from "mongoose";

const trainingSampleSchema = new mongoose.Schema(
  {
    sourceScanId: { type: String, default: null },
    features: {
      domain_age: Number,
      https_status: Number,
      phone_validity: Number,
      address_validity: Number,
      negative_keywords_count: Number,
      price_anomaly: Number,
      review_sentiment: Number,
      has_email: Number,
      crime_moderate_count: Number
    },
    label: {
      type: String,
      enum: ["Safe", "Suspicious", "High Risk"],
      required: true
    }
  },
  { timestamps: true }
);

export const TrainingSampleModel =
  mongoose.models.TrainingSample ||
  mongoose.model("TrainingSample", trainingSampleSchema);

