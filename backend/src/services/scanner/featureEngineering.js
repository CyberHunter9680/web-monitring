import { clamp } from "./helpers.js";

export const buildModelFeatures = (signals) => {
  const validPhones = signals._validPhones || signals.phoneNumbers || [];
  const validEmails = signals._validEmails || signals.emails || [];
  const crimeStrongCount = signals.crimeAnalysis?.strong?.length ?? 0;
  const crimeModerateCount = signals.crimeAnalysis?.moderate?.length ?? 0;
  const reviewSentiment = signals.reviewSentiment ?? 0.5;

  return {
    domain_age: clamp(signals.domainAgeMonths / 60, 0, 1),
    https_status: signals.httpsStatus ? 1 : 0,
    phone_validity: validPhones.length > 0 ? 1 : 0,
    address_validity: signals.addressValidity ? 1 : 0,
    negative_keywords_count: clamp(crimeStrongCount / 5, 0, 1),
    price_anomaly: (signals.priceAnomalies?.length ?? 0) > 0 ? 1 : 0,
    review_sentiment: clamp(reviewSentiment, 0, 1),
    has_email: validEmails.length > 0 ? 1 : 0,
    crime_moderate_count: clamp(crimeModerateCount / 5, 0, 1),
  };
};

