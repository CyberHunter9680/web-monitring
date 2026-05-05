import { z } from "zod";

export const scanPayloadSchema = z.object({
  url: z.string().optional(),
  urls: z.union([z.string(), z.array(z.string()).min(1)]).optional()
});

export const predictPayloadSchema = z.object({
  features: z.object({
    domain_age: z.number().min(0).max(1),
    https_status: z.number().min(0).max(1),
    phone_validity: z.number().min(0).max(1),
    address_validity: z.number().min(0).max(1),
    negative_keywords_count: z.number().min(0).max(1),
    price_anomaly: z.number().min(0).max(1),
    review_sentiment: z.number().min(0).max(1),
    has_email: z.number().min(0).max(1),
    crime_moderate_count: z.number().min(0).max(1)
  })
});
