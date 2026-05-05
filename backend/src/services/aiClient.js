import axios from "axios";
import { env } from "../config/env.js";
import { clamp } from "./scanner/helpers.js";

// ─────────────────────────────────────────────────────────────────────────────
// HEURISTIC FALLBACK (used when AI service is unavailable)
// Aligned with new strict classification policy — conservative bias toward SAFE
// ─────────────────────────────────────────────────────────────────────────────
const getFallbackPrediction = (features) => {
  // Only penalize for REAL risk signals — not weak indicators
  let score = 0;

  // Strong signals (high weight)
  if (features.price_anomaly > 0) score += 30;           // confirmed counterfeit pricing
  if (features.negative_keywords_count > 2) score += 20; // multiple crime keyword matches

  // Moderate signals (medium weight)
  if (features.domain_age < 3) score += 25;              // extremely new domain
  else if (features.domain_age < 6) score += 12;         // recently created

  // Trust BONUSES (reduce score for legitimate signals)
  if (features.https_status) score -= 5;                 // has HTTPS
  if (features.phone_validity) score -= 8;               // valid phone found
  if (features.address_validity) score -= 5;             // address found

  // Sentiment
  if (features.review_sentiment < 0.2) score += 10;      // heavily negative content

  const riskScore = clamp(Math.round(score), 0, 100);

  // Conservative thresholds — only flag at higher confidence
  const classification =
    riskScore >= 75 ? "High Risk"
    : riskScore >= 45 ? "Suspicious"
    : "Safe";

  return {
    risk_score: riskScore,
    classification,
    model: "heuristic-fallback-v2",
    reasons: [],
  };
};

export const predictRisk = async (features) => {
  try {
    const response = await axios.post(
      `${env.aiServiceUrl}/predict`,
      { features },
      { timeout: 5000 }
    );
    return response.data;
  } catch {
    return getFallbackPrediction(features);
  }
};

export const queueTrainingSample = async (features, label) => {
  try {
    await axios.post(
      `${env.aiServiceUrl}/training-samples`,
      { features, label },
      { timeout: 5000 }
    );
  } catch {
    // Silently continue — training is optional background task
  }
};
